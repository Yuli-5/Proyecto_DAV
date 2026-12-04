-- LinguArena - Esquema de la base de datos y datos semilla

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================================
-- usuarios y sesiones
-- =====================================================================

CREATE TABLE IF NOT EXISTS usuarios (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nombre VARCHAR(80) NOT NULL,
    correo VARCHAR(150) UNIQUE NOT NULL,
    contrasena_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('estudiante', 'docente', 'administrador')),
    avatar_url TEXT,
    fecha_registro TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS estudiantes (
    id UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    nivel_mcer VARCHAR(2) CHECK (nivel_mcer IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
    xp INTEGER NOT NULL DEFAULT 0,
    nivel_jugador INTEGER NOT NULL DEFAULT 1,
    monedas INTEGER NOT NULL DEFAULT 0,
    racha_actual INTEGER NOT NULL DEFAULT 0,
    mejor_racha INTEGER NOT NULL DEFAULT 0,
    ultimo_dia_activo DATE,
    escudos INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS docentes (
    id UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    institucion VARCHAR(120)
);

CREATE TABLE IF NOT EXISTS administradores (
    id UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    num_soluciones INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sesiones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    refresh_token_hash VARCHAR(64) NOT NULL UNIQUE,
    expira_en TIMESTAMP WITH TIME ZONE NOT NULL,
    creada_en TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sesiones_usuario ON sesiones(usuario_id);

-- =====================================================================
-- capítulos (storylines, capitulos, escenas, actividades) y nivelación
-- =====================================================================


-- =====================================================================
-- progreso y gamificación
-- =====================================================================


-- =====================================================================
-- grupos
-- =====================================================================