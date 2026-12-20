#!/bin/sh
# Start command for hosts that run a single container (Render): there is no
# separate migration step as in docker-compose.yml.
set -e
node ./node_modules/typeorm/cli.js migration:run -d dist/config/database/data-source.js
exec node dist/main.js
