-- Every hour the database looks at the clock itself, so the switch works without any web server.
create extension if not exists pg_cron;
select cron.schedule('deceng-brankas-heartbeat', '17 * * * *', 'select deceng_brankas.tick()');
