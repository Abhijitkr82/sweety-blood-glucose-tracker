-- Sweety schema. Applied once by "npm run migrate".

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL CHECK (length(trim(name)) > 0),
  email         VARCHAR(255) NOT NULL,
  password_hash TEXT         NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT users_email_unique UNIQUE (email),
  CONSTRAINT users_email_lowercase CHECK (email = lower(email))
);

CREATE TABLE readings (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_date DATE        NOT NULL,
  slot         VARCHAR(20) NOT NULL,
  value        INTEGER     NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT readings_slot_allowed
    CHECK (slot IN ('morning', 'after_breakfast', 'after_lunch', 'after_dinner')),
  CONSTRAINT readings_value_range
    CHECK (value BETWEEN 40 AND 600),
  -- one reading per slot per user per day (this also limits a day to 4 readings)
  CONSTRAINT readings_user_date_slot_unique
    UNIQUE (user_id, reading_date, slot)
);

CREATE INDEX readings_user_date_idx ON readings (user_id, reading_date);

-- Future dates are blocked with a trigger (a CHECK using CURRENT_DATE is not
-- allowed to change over time). The API applies the exact rule using
-- APP_TIMEZONE. This trigger is a database-level backstop and allows one day of
-- margin because CURRENT_DATE here is the database (UTC) date.
CREATE FUNCTION prevent_future_reading_date() RETURNS trigger AS $$
BEGIN
  IF NEW.reading_date > CURRENT_DATE + 1 THEN
    RAISE EXCEPTION 'Future dates are not allowed.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER readings_no_future_date
  BEFORE INSERT OR UPDATE OF reading_date ON readings
  FOR EACH ROW EXECUTE FUNCTION prevent_future_reading_date();
