CREATE TABLE device_card_budget (
    id INTEGER PRIMARY KEY CHECK (id=1),
    used INTEGER NOT NULL CHECK (used>=0)
);
INSERT INTO device_card_budget (id,used) VALUES (1,0);
