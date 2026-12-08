CREATE TABLE transcriptions (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title            VARCHAR(200) NOT NULL,
    content          TEXT         NOT NULL,
    duration_seconds INTEGER      NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_transcriptions_created_at ON transcriptions (created_at DESC);
