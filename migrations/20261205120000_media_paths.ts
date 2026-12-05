import type { Knex } from "knex";

// 1. Pictures moved from Amazon S3 to the SQCF server's own media folder.
//    Stored links become relative paths:
//      https://sqcf.s3.ap-southeast-1.amazonaws.com/paintings/IMG_3675.jpg  ->  paintings/IMG_3675.jpg
//    The app adds MEDIA_BASE_URL (https://sqcf.dndlab.xyz/media) when it shows them.
// 2. Every varchar(255) column becomes text, so long titles, captions and details fit.
//
// IMPORTANT: deploy this only after the files are in /srv/sqcf-media on the server
// (see MIGRATION_PLAN.md, Phase 1), or pictures will be missing until they are.

const S3 = "https://sqcf.s3.ap-southeast-1.amazonaws.com/";

const TABLES = [
  "arts", "book_covers", "posters", "logos", "master_heads", "calligraphies", "portraits",
  "crest_designs", "textiles", "illustrations_cards", "photographs", "writings_by_qc",
  "writings_on_qc", "tahera_arts", "writings_by_tc",
];

export async function up(knex: Knex): Promise<void> {
  for (const t of TABLES) {
    if (!(await knex.schema.hasTable(t))) continue;

    const cols = await knex("information_schema.columns")
      .select("column_name")
      .where({ table_schema: "public", table_name: t, data_type: "character varying" });
    for (const { column_name } of cols) {
      await knex.raw(`ALTER TABLE ?? ALTER COLUMN ?? TYPE text`, [t, column_name]);
    }

    await knex.raw(
      // ::int matters: an untyped parameter makes Postgres pick the regex form of substring.
      `UPDATE ?? SET "imageUrl" = substr("imageUrl", ?::int) WHERE "imageUrl" LIKE ?`,
      [t, S3.length + 1, `${S3}%`]
    );
  }
}

export async function down(knex: Knex): Promise<void> {
  // Puts the S3 prefix back on relative paths. Files uploaded after the move
  // do not exist in S3, so their links would break: only use this to roll back right away.
  for (const t of TABLES) {
    if (!(await knex.schema.hasTable(t))) continue;
    await knex.raw(
      `UPDATE ?? SET "imageUrl" = ?::text || "imageUrl"
       WHERE "imageUrl" <> '' AND "imageUrl" NOT LIKE 'http%' AND "imageUrl" NOT LIKE '/%'`,
      [t, S3]
    );
  }
}
