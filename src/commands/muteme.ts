import {Command} from "../types/Command";
import Client from "../util/Client";
import Logger from "../util/Logger";
import {
    ChatInputCommandInteraction,
    InteractionContextType,
    Message,
    PermissionsBitField,
    SlashCommandBuilder,
    SlashCommandOptionsOnlyBuilder
} from "discord.js";
import {CONSTANTS} from "../util/config";

/**
 * The muteme command
 *
 * @author Soni
 * @since 7.7.0
 * @see {@link Command}
 */
export default class MuteMe implements Command
{
    name = 'muteme';
    description = 'Mute yourself';
    client: Client;
    logger = new Logger(MuteMe.name);
    category: 'moderation' = 'moderation';

    /**
     * Creates a new muteme command
     *
     * @param {Client} client The Client the command is attached to
     *
     * @author Soni
     * @since 7.7.0
     * @see {@link Client}
     */
    constructor(client: Client)
    {
        this.client = client;
    }

    /**
     * Executes the command
     *
     * @param {ChatInputCommandInteraction<"cached">} i The command interaction
     * @returns {Promise<Message<boolean>>} The reply sent by the bot
     *
     * @author Soni
     * @since 7.7.0
     * @see {@link ChatInputCommandInteraction}
     */
    async execute(i: ChatInputCommandInteraction<'cached'>): Promise<Message>
    {
        // Get the member
        const member = i.member;

        // Make sure the bot has mute permissions
        const bot = i.guild.members.me;
        if (!bot?.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return await i.editReply({
            embeds: [
                this.client.defaultEmbed()
                    .setColor(CONSTANTS.COLORS.warning)
                    .setTitle("Couldn't mute you")
                    .addFields([
                        {
                            name: 'The bot is missing permissions',
                            value: 'The bot needs the *Time out members* permission to use this command'
                        }
                    ])
            ]
        });

        // Make sure the member doesn't have administrative privileges
        if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return await i.editReply({ embeds: [
            this.client.defaultEmbed()
                .setColor(CONSTANTS.COLORS.warning)
                .setTitle("Couldn't mute you")
                .addFields([
                    {
                        name: 'You have administrative permissions',
                        value: 'Discord does not allow server owners or admins to be timed out.'
                    }
                ])
        ] });

        // Make sure the bot's role is above the member's highest role
        if (bot.roles.highest.comparePositionTo(member.roles.highest) <= 0) return await i.editReply({
            embeds: [
                this.client.defaultEmbed()
                    .setColor(CONSTANTS.COLORS.warning)
                    .setTitle("Couldn't mute you")
                    .addFields([
                        {
                            name: `Bot's role is too low`,
                            value: `The bot's highest role must be above your highest role to perform this action.`
                        }
                    ])
            ]
        });

        // Get mute duration
        const duration = i.options.getInteger('minutes', true);

        // Get mute reason
        let reason = i.options.getString('reason');
        if (!reason) reason = 'Self-requested timeout';

        // Mute the member
        try
        {
            await member.timeout(duration * 60 * 1000, reason);

            // Send a success message
            return await i.editReply({ embeds: [
                this.client.defaultEmbed()
                    .setColor(CONSTANTS.COLORS.success)
                    .setTitle('You muted yourself')
                    .addFields([
                        {
                            name: 'Duration',
                            value: `${duration} minute(s)`
                        },
                        {
                            name: 'Reason',
                            value: reason
                        }
                    ])
            ] });
        }
        catch (error)
        {
            // This should never happen - show an error to the user
            return await i.editReply({ embeds: [
                this.client.errorEmbed(error)
            ] });
        }
    }

    /**
     * The slash command builder for this command interaction
     *
     * @returns {Promise<SlashCommandOptionsOnlyBuilder>} The slash command builder for this command interaction
     */
    async slashCommand(): Promise<SlashCommandOptionsOnlyBuilder>
    {
        return new SlashCommandBuilder()
            .setName(this.name)
            .setDescription(this.description)
            .setContexts(InteractionContextType.Guild)
            .addIntegerOption(option => option.setName('minutes')
                .setDescription('How many minutes to mute yourself for')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(40320))
            .addStringOption(option => option.setName('reason')
                .setDescription('The reason for the mute'));
    }
}
