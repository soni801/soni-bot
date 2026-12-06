import ReminderEntity, { RecurrenceType } from '../entity/Reminder.entity';
import Thread from '../types/Thread';
import type Client from '../util/Client';
import Logger from '../util/Logger';
import { PermissionFlagsBits } from 'discord.js';

/**
 * The `reminder` thread handles fetching reminders and sending notifications for ones that are due.
 *
 * @author Soni
 * @since 7.5.3
 * @see {@link Thread}
 */
export default class Reminder implements Thread
{
    private readonly _client: Client;
    private readonly _logger = new Logger(Reminder.name);

    /**
     * Indicates whether the reminder thread is currently running.
     */
    private _running = false;

    /**
     * The amount of time to sleep between processing cycles.
     */
    private _sleepAmount = 1000;

    /**
     * Creates a new Reminder thread instance.
     *
     * @param client - The Discord client instance used to interact with the bot.
     */
    constructor(client: Client)
    {
        this._client = client;
    }

    /**
     * Starts the reminder thread.
     * Continuously processes reminders every second until the thread is stopped.
     *
     * @author Soni
     * @since 7.5.3
     */
    async start()
    {
        this._logger.info('Starting reminder thread...');
        this._running = true;

        while (this._running)
        {
            await this._processReminders();
            await this._sleep(this._sleepAmount);
            this._logger.debug(`Sleeping for ${this._sleepAmount}ms...`);
        }
    }

    /**
     * Stops the reminder thread.
     * The thread will stop after completing the current processing cycle.
     *
     * @author Soni
     * @since 7.5.3
     */
    stop()
    {
        this._running = false;
        this._logger.info('Stopped reminder thread');
    }

    /**
     * Fetches and processes all due reminders.
     *
     * @author Soni
     * @since 7.5.3
     */
    private async _processReminders()
    {
        // Fetch all due reminders
        const reminders = await this._client.fetchReminders(true).catch((e: Error) =>
        {
            this._logger.error(`An error occurred while fetching reminders: ${e.message}`);
            return [] as ReminderEntity[];
        });

        await Promise.all(reminders.map(reminder => this._remind(reminder).catch((e: Error) =>
        {
            // The reminder was probably created in a channel that the bot doesn't have access to.
            this._logger.error(`An error occurred while trying to process reminder #${reminder.id}: ${e.message}`);
            console.error(e);
        })));
    }

    /**
     * Pauses execution for a specified duration.
     *
     * @param ms - The number of milliseconds to sleep.
     * @returns A promise that resolves after the specified duration.
     *
     * @author Soni
     * @since 7.5.3
     */
    private async _sleep(ms: number): Promise<void>
    {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Reminds a user of a given reminder
     *
     * @param {ReminderEntity} reminder The reminder to remind the user of
     * @returns {Promise<ReminderEntity>} The reminder
     *
     * @author Soni
     * @since 6.0.0
     * @see {@link ReminderEntity}
     */
    private async _remind(reminder: ReminderEntity): Promise<ReminderEntity>
    {
        // Fetch the channel and user from the client cache
        const channel = await this._client.channels.fetch(reminder.channel);

        if (!channel)
        {
            this._logger.warn(`Did not send reminder #${reminder.id}: channel ${reminder.channel} does not exist`);
            this._logger.verbose(`Set reminder #${reminder.id} to inactive`);
            reminder.active = false;
            return await reminder.save();
        }

        // Make sure the channel is one that messages can be sent in
        if (!channel.isSendable())
        {
            this._logger.warn(`Did not send reminder #${reminder.id}: channel ${reminder.channel} is not a text channel`);
            this._logger.verbose(`Set reminder #${reminder.id} to inactive`);
            reminder.active = false;
            return await reminder.save();
        }

        // Make sure the bot has permission to send messages in the channel
        // Threads use a separate permission for sending messages, and DMs have no permissions
        const permission = channel.isThread() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages;
        if (!this._client.user || (!channel.isDMBased() && !channel.permissionsFor(this._client.user)?.has(permission)))
        {
            this._logger.warn(`Did not send reminder #${reminder.id}: missing permission to send messages in channel ${reminder.channel}`);
            this._logger.verbose(`Set reminder #${reminder.id} to inactive`);
            reminder.active = false;
            return await reminder.save();
        }

        // Fetch the user after confirming that the reminder can be delivered.
        const user = await this._client.users.fetch(reminder.user);

        // Send the reminder
        await channel.send({
            content: `> ${user}`,
            embeds: [
                this._client.defaultEmbed()
                    .setTitle('Reminder')
                    .addFields([
                        {
                            name: 'Here is your reminder',
                            value: reminder.content
                        }
                    ])
            ]
        });

        // Log the reminder
        this._logger.info(`Reminded ${user.username} of reminder #${reminder.id}`);

        // Reschedule recurring reminders, otherwise mark the reminder as inactive
        if (reminder.recurrence !== null)
        {
            // Skip any occurrences that were missed (e.g. while the bot was offline)
            let due = reminder.due;
            do due = this._nextOccurrence(due, reminder.recurrence, reminder.recurrenceInterval);
            while (due.getTime() <= Date.now());

            reminder.due = due;
            this._logger.verbose(`Rescheduled reminder #${reminder.id} to ${due.toISOString()}`);
        }
        else reminder.active = false;

        return await reminder.save();
    }

    /**
     * Calculates the next occurrence of a recurring reminder.
     * Monthly and yearly recurrences are clamped to the last day of the target month (e.g. Jan 31 -> Feb 28).
     *
     * @param {Date} date The current due date
     * @param {RecurrenceType} recurrence The unit of recurrence
     * @param {number} interval The amount of recurrence units between each occurrence
     * @returns {Date} The next due date
     */
    private _nextOccurrence(date: Date, recurrence: RecurrenceType, interval = 1): Date
    {
        const next = new Date(date);
        if (!Number.isInteger(interval) || interval < 1) interval = 1;

        switch (recurrence)
        {
            case RecurrenceType.Hourly: next.setUTCHours(next.getUTCHours() + interval); break;
            case RecurrenceType.Daily: next.setUTCDate(next.getUTCDate() + interval); break;
            case RecurrenceType.Weekly: next.setUTCDate(next.getUTCDate() + 7 * interval); break;
            case RecurrenceType.Monthly:
            case RecurrenceType.Yearly:
            {
                const months = (recurrence === RecurrenceType.Monthly ? 1 : 12) * interval;
                const day = next.getUTCDate();
                next.setUTCDate(1);
                next.setUTCMonth(next.getUTCMonth() + months);
                const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
                next.setUTCDate(Math.min(day, lastDay));
                break;
            }
        }

        return next;
    }
}
