import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    const hasArt = await knex.schema.hasTable('art');
    const hasArts = await knex.schema.hasTable('arts');

    if (hasArt && !hasArts) {
        await knex.schema.renameTable('art', 'arts');
    }
}

export async function down(knex: Knex): Promise<void> {
    const hasArt = await knex.schema.hasTable('art');
    const hasArts = await knex.schema.hasTable('arts');

    if (hasArts && !hasArt) {
        await knex.schema.renameTable('arts', 'art');
    }
}
