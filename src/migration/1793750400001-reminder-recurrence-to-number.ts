import { MigrationInterface, QueryRunner } from 'typeorm';

// noinspection JSUnusedGlobalSymbols
/**
 * Converts reminder.recurrence from the old string enum (reminder_recurrence_enum) to a smallint holding a RecurrenceType number.
 * Only does anything on databases where the recurrence column was created as an enum.
 *
 * @see {@link MigrationInterface}
 */
export class reminderRecurrenceToNumber1793750400001 implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void>
    {
        const [ column ] = await queryRunner.query(
            `SELECT data_type FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'reminder' AND column_name = 'recurrence'`
        );

        if (column?.data_type === 'USER-DEFINED')
        {
            await queryRunner.query(`ALTER TABLE "reminder" ALTER COLUMN "recurrence" DROP DEFAULT`);
            await queryRunner.query(`
                ALTER TABLE "reminder" ALTER COLUMN "recurrence" TYPE smallint USING (
                    CASE "recurrence"::text
                        WHEN 'hourly' THEN 0
                        WHEN 'daily' THEN 1
                        WHEN 'weekly' THEN 2
                        WHEN 'monthly' THEN 3
                        WHEN 'yearly' THEN 4
                    END
                )
            `);
            await queryRunner.query(`ALTER TABLE "reminder" ALTER COLUMN "recurrence" SET DEFAULT NULL`);
        }

        await queryRunner.query(`DROP TYPE IF EXISTS "reminder_recurrence_enum"`);
    }

    public async down(): Promise<void>
    {
        // The column stays a smallint, which is what the reminder-recurrence migration now creates
    }
}
