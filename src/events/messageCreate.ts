import { Message } from 'discord.js';
import { responses } from '../responses/mention.json';
import { event } from '../types/events';
import Client from '../util/Client';

/**
 * The messageCreate event
 *
 * @param {Client<true>} client The Client to use for the event
 * @param {Message} m The Message that was created
 * @returns {Promise<Message<boolean>>} The provided Message
 *
 * @author Soni
 * @since 6.0.1
 * @see {@link ClientEvents.messageCreate}
 * @see {@link react}
 * @see {@link replyToQuestion}
 */
const messageCreate: event<'messageCreate'> = async (client: Client<true>, m: Message): Promise<Message> =>
{
    react(client, m, ['ew'], '808988372948615178');
    react(client, m, ['dbrug'], '808989500058894376');
    react(client, m, mentions(client.user.id), '\u{1F440}');

    replyToQuestion(client, m);

    return m;
};

/**
 * Reacts to a message that contains any of the given phrases
 *
 * @param {Client<true>} client The Client to use for the reaction
 * @param {Message} message The message to react to
 * @param {string[]} phrases The phrases to search for
 * @param {string} emoji The Unicode emoji or custom emoji ID to react with
 *
 * @author Soni
 * @since 6.0.1
 */
function react(client: Client<true>, message: Message, phrases: string[], emoji: string)
{
    // Make sure the message happened in a guild
    if (!message.inGuild()) return;

    // Check if the message includes any of the provided phrases
    const content = message.content.toLowerCase();
    const match = phrases.find(phrase => content.startsWith(phrase)
        || content.includes(" " + phrase)
        || content.includes(":" + phrase));
    if (match === undefined) return;

    // Fetch the channel
    const channel = message.channel;

    // Fetch the guild
    const guild = client.guilds.cache.get(message.guildId);
    if (guild === undefined) return;

    // Fetch the emote if it is custom
    const isEmojiId = /^\d+$/.test(emoji);
    const emote = isEmojiId ? client.emojis.cache.get(emoji) : emoji;
    if (emote === undefined) return client.logger.error(`Failed to react with emote ${emoji} to phrase '${match}' in #${channel.name}, ${guild.name} because it doesn't exist`);

    // React with the emote
    message.react(emote).then(() => client.logger.info(`Reacted with emote ${emote} to phrase '${match}' in #${channel.name}, ${guild.name}`));
}

/**
 * Gets the mention strings for a user
 *
 * @param {string} userId The ID of the user to mention
 * @returns {string[]} The standard and legacy mention strings
 *
 * @author Soni
 * @since 7.7.0
 */
function mentions(userId: string): string[]
{
    return [`<@${userId}>`, `<@!${userId}>`];
}

/**
 * Sends a random reply to a question that starts with a mention of the bot
 *
 * @param {Client<true>} client The Client to use for the reply
 * @param {Message} message The message to reply to
 * @returns {void} Nothing
 *
 * @author Soni
 * @since 7.7.0
 */
function replyToQuestion(client: Client<true>, message: Message)
{
    // Check if the message starts with a bot mention
    const botMentions = mentions(client.user.id);
    const mention = botMentions.find(tag => message.content.startsWith(tag));
    if (!mention) return;

    // Check if the question ends with a question mark
    const question = message.content.slice(mention.length).trimEnd();
    if (!question.endsWith('?')) return;

    // Ignore questions made up of only question marks and whitespace
    if (!question.replace(/\?/g, '').trim()) return;

    // Reply with a random response
    const response = responses[client.randomNumber(0, responses.length)];
    message.reply(response)
        .then(() => client.logger.info(`Replied to question from ${message.author.username}`))
        .catch(e => client.logger.warn(`Failed to reply to mention: ${e}`));
}

// noinspection JSUnusedGlobalSymbols
export default messageCreate;
