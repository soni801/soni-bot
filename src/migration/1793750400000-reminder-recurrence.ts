import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

// noinspection JSUnusedGlobalSymbols
/**
 * Adds recurrence support to reminders: a recurrence type (a RecurrenceType number: 0 = hourly, 1 = daily, ...) and an interval (e.g. every 3 months).
 *
 * @see {@link MigrationInterface}
 */
export class reminderRecurrence1793750400000 implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void>
    {
        if (!await queryRunner.hasColumn('reminder', 'recurrence'))
        {
            await queryRunner.addColumn('reminder', new TableColumn({
                name: 'recurrence',
                type: 'smallint',
                isNullable: true,
                default: null
            }));
        }

        if (!await queryRunner.hasColumn('reminder', 'recurrence_interval'))
        {
            await queryRunner.addColumn('reminder', new TableColumn({
                name: 'recurrence_interval',
                type: 'integer',
                default: 1
            }));
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void>
    {
        if (await queryRunner.hasColumn('reminder', 'recurrence_interval'))
            await queryRunner.dropColumn('reminder', 'recurrence_interval');

        if (await queryRunner.hasColumn('reminder', 'recurrence'))
            await queryRunner.dropColumn('reminder', 'recurrence');
    }
}
