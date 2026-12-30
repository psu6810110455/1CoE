-- Rollback 001: Remove only Tech Empire V1 tables (keeps users, game_saves, memorials untouched)

DROP TABLE IF EXISTS market_trades;
DROP TABLE IF EXISTS market_orders;
DROP TABLE IF EXISTS room_snapshots;
DROP TABLE IF EXISTS room_actions;
DROP TABLE IF EXISTS cities;
DROP TABLE IF EXISTS room_players;
DROP TABLE IF EXISTS rooms;
