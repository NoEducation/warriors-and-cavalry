-- 0001_Initial.sql: the first migration. It creates nothing yet; it exists so the journal and the pipeline run end to
-- end from day one.
--
-- Rules for every script in this folder:
--   * Name it NNNN_Description.sql (four digits, then a description). Scripts run once each, in name order.
--   * Never edit a script that has been applied anywhere. A change to the schema is a new script.
--   * One run is one transaction: if any script fails, nothing from that run stays.
--   * EF Core in the server maps these tables but never creates or changes them.
SELECT 1;
