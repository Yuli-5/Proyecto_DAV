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

CREATE TABLE IF NOT EXISTS tokens_recuperacion (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expira_en TIMESTAMP WITH TIME ZONE NOT NULL,
    usado_en TIMESTAMP WITH TIME ZONE,
    creado_en TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- =====================================================================
-- capítulos (storylines, capitulos, escenas, actividades) y nivelación
-- =====================================================================

CREATE TABLE IF NOT EXISTS storylines (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    titulo VARCHAR(120) NOT NULL,
    tema VARCHAR(60) NOT NULL,
    nivel_mcer VARCHAR(2) NOT NULL CHECK (nivel_mcer IN ('A1','A2','B1','B2','C1','C2')),
    descripcion TEXT,
    portada_url TEXT,
    publicada BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS personajes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    storyline_id UUID NOT NULL REFERENCES storylines(id) ON DELETE CASCADE,
    nombre VARCHAR(60) NOT NULL,
    descripcion TEXT,
    avatar_url TEXT,
    UNIQUE (storyline_id, nombre)
);

CREATE TABLE IF NOT EXISTS capitulos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    storyline_id UUID NOT NULL REFERENCES storylines(id) ON DELETE CASCADE,
    numero INTEGER NOT NULL CHECK (numero >= 1),
    titulo VARCHAR(120) NOT NULL,
    puntaje_minimo INTEGER NOT NULL DEFAULT 60 CHECK (puntaje_minimo BETWEEN 0 AND 100),
    UNIQUE (storyline_id, numero)
);

CREATE TABLE IF NOT EXISTS escenas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    capitulo_id UUID NOT NULL REFERENCES capitulos(id) ON DELETE CASCADE,
    orden INTEGER NOT NULL CHECK (orden >= 1),
    tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('narracion','dialogo')),
    texto TEXT NOT NULL,
    personaje_id UUID REFERENCES personajes(id) ON DELETE SET NULL,
    imagen_url TEXT,
    audio_url TEXT,
    UNIQUE (capitulo_id, orden)
);

CREATE TABLE IF NOT EXISTS actividades (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    escena_id UUID NOT NULL REFERENCES escenas(id) ON DELETE CASCADE,
    orden INTEGER NOT NULL DEFAULT 1, 
    tipo VARCHAR(15) NOT NULL CHECK (tipo IN ('vocabulario','comprension','escucha','escritura','pronunciacion')),
    enunciado TEXT NOT NULL,
    audio_url TEXT,
    opciones JSONB,               -- [{"clave":"a","texto":"..."}] o NULL si es texto libre
    respuesta_correcta JSONB NOT NULL,  -- "a", "texto esperado" o ["a","c"] (ordenar/emparejar)
    explicacion TEXT,
    pista TEXT,
    costo_pista INTEGER NOT NULL DEFAULT 0,
    xp INTEGER NOT NULL DEFAULT 0
);

-- Preguntas de la prueba de nivel (cada una pertenece a un nivel MCER para calificar)
CREATE TABLE IF NOT EXISTS preguntas_nivel (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nivel_mcer VARCHAR(2) NOT NULL CHECK (nivel_mcer IN ('A1','A2','B1','B2','C1','C2')),
    tipo VARCHAR(15) NOT NULL CHECK (tipo IN ('vocabulario','comprension','escucha','escritura','pronunciacion')),
    enunciado TEXT NOT NULL,
    contexto TEXT,
    audio_url TEXT,
    opciones JSONB,
    respuesta_correcta JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS pruebas_nivel (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    estudiante_id UUID NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
    fecha TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(12) NOT NULL DEFAULT 'en_curso' CHECK (estado IN ('en_curso','completada')),
    puntaje INTEGER CHECK (puntaje BETWEEN 0 AND 100),
    nivel_asignado VARCHAR(2) CHECK (nivel_asignado IN ('A1','A2','B1','B2','C1','C2'))
);

CREATE INDEX IF NOT EXISTS idx_capitulos_storyline ON capitulos(storyline_id);
CREATE INDEX IF NOT EXISTS idx_pruebas_estudiante ON pruebas_nivel(estudiante_id);

-- ---------------------------------------------------------------------
-- Datos semilla: primera storyline y preguntas de la prueba de nivel
-- (ids fijos para que ON CONFLICT evite duplicados si se vuelve a ejecutar)
-- ---------------------------------------------------------------------

INSERT INTO storylines (id, titulo, tema, nivel_mcer, descripcion, portada_url, publicada) VALUES
('10000000-0000-4000-8000-000000000001', 'Tu primer día como ingeniero', 'Ingeniería', 'A2',
 'Conoce a tu equipo, entiende tus primeras tareas y sobrevive a tu primera reunión en inglés.',
 '/portadas/primer-dia.svg', TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO personajes (id, storyline_id, nombre, descripcion, avatar_url) VALUES
('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Maya',
 'Tu mentora, ingeniera de software senior.', NULL),
('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Leo',
 'Compañero de equipo, siempre con prisa.', NULL)
ON CONFLICT DO NOTHING;

INSERT INTO capitulos (id, storyline_id, numero, titulo, puntaje_minimo) VALUES
('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 1, 'Welcome to the team', 60),
('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 2, 'Your first task', 60),
('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 3, 'The first meeting', 60)
ON CONFLICT DO NOTHING;

INSERT INTO escenas (id, capitulo_id, orden, tipo, texto, personaje_id, imagen_url, audio_url) VALUES
-- Capítulo 1
('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 1, 'narracion',
 'It is your first morning at the office. A woman waves at you from her desk.',
 NULL, NULL, NULL),
('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 2, 'dialogo',
 'Maya: Hi! I''m Maya. Your first deadline is on Friday.',
 '20000000-0000-4000-8000-000000000001', NULL, '/audios/c1e2.mp3'),
('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 3, 'dialogo',
 'Leo: Hey! I''m Leo. Do you want some coffee before the meeting?',
 '20000000-0000-4000-8000-000000000002', NULL, '/audios/c1e3.mp3'),
-- Capítulo 2
('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', 1, 'narracion',
 'Maya gives you a laptop and a list of tasks for the week.',
 NULL, NULL, NULL),
('40000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002', 2, 'dialogo',
 'Maya: Please finish the report and send it to the team by Wednesday.',
 '20000000-0000-4000-8000-000000000001', NULL, '/audios/c2e2.mp3'),
('40000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000002', 3, 'dialogo',
 'Leo: Don''t worry, I can help you with the code.',
 '20000000-0000-4000-8000-000000000002', NULL, '/audios/c2e3.mp3'),
-- Capítulo 3
('40000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000003', 1, 'narracion',
 'At ten o''clock, everyone enters the meeting room. You are a little nervous.',
 NULL, NULL, NULL),
('40000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000003', 2, 'dialogo',
 'Maya: Please introduce yourself to the team.',
 '20000000-0000-4000-8000-000000000001', NULL, '/audios/c3e2.mp3'),
('40000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000003', 3, 'narracion',
 'The meeting goes well. Maya smiles and says: "Welcome to the team!"',
 NULL, NULL, NULL)
ON CONFLICT DO NOTHING;

INSERT INTO actividades (id, escena_id, tipo, enunciado, audio_url, opciones, respuesta_correcta, explicacion, pista, costo_pista, xp) VALUES
-- Capítulo 1
('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'vocabulario',
 'What does ''deadline'' mean?', NULL,
 '[{"clave":"a","texto":"fecha límite"},{"clave":"b","texto":"reunión"},{"clave":"c","texto":"vacaciones"},{"clave":"d","texto":"sueldo"}]',
 '"a"',
 '''Deadline'' es la fecha o la hora máxima para entregar algo.',
 'Piensa en la palabra "plazo".', 5, 10),
('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003', 'escritura',
 'Complete the sentence: "Nice to ___ you."', NULL,
 NULL,
 '"meet"',
 '"Nice to meet you" es la forma estándar de saludar a alguien que conoces por primera vez.',
 'Es un verbo que empieza con "m".', 5, 10),
-- Capítulo 2
('50000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000005', 'comprension',
 'When must you send the report to the team?', NULL,
 '[{"clave":"a","texto":"Monday"},{"clave":"b","texto":"Wednesday"},{"clave":"c","texto":"Friday"},{"clave":"d","texto":"Sunday"}]',
 '"b"',
 'Maya dice "by Wednesday": el reporte se envía a más tardar el miércoles.',
 'Fíjate en la última palabra de la frase de Maya.', 5, 10),
('50000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000006', 'escucha',
 'Listen to Leo. What does he offer?', '/audios/c2e3.mp3',
 '[{"clave":"a","texto":"Help with the code"},{"clave":"b","texto":"Coffee"},{"clave":"c","texto":"A new laptop"}]',
 '"a"',
 'Leo dice "I can help you with the code": ofrece ayudarte con el código.',
 'La palabra clave es "help".', 5, 15),
-- Capítulo 3
('50000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000008', 'comprension',
 'Put the words in order to introduce yourself.', NULL,
 '[{"clave":"1","texto":"engineer"},{"clave":"2","texto":"I"},{"clave":"3","texto":"new"},{"clave":"4","texto":"am"},{"clave":"5","texto":"a"}]',
 '["2","4","5","3","1"]',
 'El orden correcto es "I am a new engineer": sujeto, verbo, artículo, adjetivo y sustantivo.',
 'La oración empieza con "I".', 5, 15),
('50000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000009', 'vocabulario',
 'What does ''meeting'' mean?', NULL,
 '[{"clave":"a","texto":"reunión"},{"clave":"b","texto":"sueldo"},{"clave":"c","texto":"plazo"}]',
 '"a"',
 '''Meeting'' es una reunión de varias personas para hablar de un tema.',
 'Es lo que hace el equipo en la sala a las diez.', 5, 10)
ON CONFLICT DO NOTHING;

-- Segunda y tercera storyline de la semilla (A1 y B1), para que la prueba de nivel siempre recomiende algo
INSERT INTO storylines (id, titulo, tema, nivel_mcer, descripcion, portada_url, publicada) VALUES
('10000000-0000-4000-8000-000000000002', 'Bienvenido a Londres', 'Viajes', 'A1',
 'Llega a un hotel, preséntate y pide tu primera comida en inglés.', '/portadas/londres.svg', TRUE),
('10000000-0000-4000-8000-000000000003', 'Tu primera entrevista de trabajo', 'Trabajo', 'B1',
 'Prepárate para una entrevista, habla de tu experiencia y responde a una oferta.', '/portadas/entrevista.svg', TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO personajes (id, storyline_id, nombre, descripcion, avatar_url) VALUES
('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'Emma', 'Recepcionista del hotel, muy amable.', NULL),
('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'Tom', 'Camarero del restaurante de la esquina.', NULL),
('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', 'Ms. Clark', 'Gerente de recursos humanos que te entrevista.', NULL)
ON CONFLICT DO NOTHING;

INSERT INTO capitulos (id, storyline_id, numero, titulo, puntaje_minimo) VALUES
('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 1, 'At the hotel', 60),
('30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002', 2, 'Ordering food', 60),
('30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 1, 'Before the interview', 60),
('30000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000003', 2, 'The offer', 60)
ON CONFLICT DO NOTHING;

INSERT INTO escenas (id, capitulo_id, orden, tipo, texto, personaje_id, imagen_url, audio_url) VALUES
-- Londres, capítulo 1
('40000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000004', 1, 'narracion',
 'You arrive at a small hotel in London. A friendly woman is at the desk.', NULL, NULL, NULL),
('40000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000004', 2, 'dialogo',
 'Emma: Hello! Welcome to the hotel. What is your name?',
 '20000000-0000-4000-8000-000000000003', NULL, '/audios/l1e2.mp3'),
('40000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-000000000004', 3, 'dialogo',
 'Emma: Your room is number twelve. Breakfast is at eight.',
 '20000000-0000-4000-8000-000000000003', NULL, NULL),
-- Londres, capítulo 2
('40000000-0000-4000-8000-000000000013', '30000000-0000-4000-8000-000000000005', 1, 'narracion',
 'It is lunch time. You go to a small restaurant near the hotel.', NULL, NULL, NULL),
('40000000-0000-4000-8000-000000000014', '30000000-0000-4000-8000-000000000005', 2, 'dialogo',
 'Tom: Hi! Would you like some water or juice?',
 '20000000-0000-4000-8000-000000000004', NULL, '/audios/l2e2.mp3'),
('40000000-0000-4000-8000-000000000015', '30000000-0000-4000-8000-000000000005', 3, 'narracion',
 'You say: "Water, please." Tom smiles and goes to the kitchen.', NULL, NULL, NULL),
-- Entrevista, capítulo 1
('40000000-0000-4000-8000-000000000016', '30000000-0000-4000-8000-000000000006', 1, 'narracion',
 'You wait outside an office. Your interview is at three o''clock.', NULL, NULL, NULL),
('40000000-0000-4000-8000-000000000017', '30000000-0000-4000-8000-000000000006', 2, 'dialogo',
 'Ms. Clark: Thank you for coming. Please tell me about your last job.',
 '20000000-0000-4000-8000-000000000005', NULL, '/audios/e1e2.mp3'),
('40000000-0000-4000-8000-000000000018', '30000000-0000-4000-8000-000000000006', 3, 'narracion',
 'You answer: "I have worked as a developer for two years, and I have learned a lot about teamwork."', NULL, NULL, NULL),
-- Entrevista, capítulo 2
('40000000-0000-4000-8000-000000000019', '30000000-0000-4000-8000-000000000007', 1, 'narracion',
 'A week later, you receive an email from the company.', NULL, NULL, NULL),
('40000000-0000-4000-8000-000000000020', '30000000-0000-4000-8000-000000000007', 2, 'dialogo',
 'Ms. Clark: We would like to offer you the job. Can you start next Monday?',
 '20000000-0000-4000-8000-000000000005', NULL, '/audios/e2e2.mp3'),
('40000000-0000-4000-8000-000000000021', '30000000-0000-4000-8000-000000000007', 3, 'narracion',
 'You smile and write your answer.', NULL, NULL, NULL)
ON CONFLICT DO NOTHING;

INSERT INTO actividades (id, escena_id, tipo, enunciado, audio_url, opciones, respuesta_correcta, explicacion, pista, costo_pista, xp) VALUES
('50000000-0000-4000-8000-000000000007', '40000000-0000-4000-8000-000000000011', 'vocabulario',
 'What does ''welcome'' mean?', NULL,
 '[{"clave":"a","texto":"bienvenido"},{"clave":"b","texto":"adiós"},{"clave":"c","texto":"gracias"}]', '"a"',
 '''Welcome'' se usa para recibir a alguien con amabilidad.', 'Es lo que te dicen al llegar a un lugar.', 5, 10),
('50000000-0000-4000-8000-000000000008', '40000000-0000-4000-8000-000000000012', 'comprension',
 'What time is breakfast?', NULL,
 '[{"clave":"a","texto":"At seven"},{"clave":"b","texto":"At eight"},{"clave":"c","texto":"At nine"}]', '"b"',
 'Emma dice "Breakfast is at eight": el desayuno es a las ocho.', 'Fíjate en el número que dice Emma después de "at".', 5, 10),
('50000000-0000-4000-8000-000000000009', '40000000-0000-4000-8000-000000000014', 'escucha',
 'Listen to Tom. What does he offer?', '/audios/l2e2.mp3',
 '[{"clave":"a","texto":"Water or juice"},{"clave":"b","texto":"Coffee or tea"},{"clave":"c","texto":"Pizza or salad"}]', '"a"',
 'Tom pregunta "water or juice": ofrece agua o jugo.', 'Son dos bebidas.', 5, 15),
('50000000-0000-4000-8000-000000000010', '40000000-0000-4000-8000-000000000015', 'escritura',
 'Complete the sentence: "Water, ___."', NULL, NULL, '"please"',
 '"Please" (por favor) se usa para pedir las cosas con cortesía.', 'Es la palabra mágica para pedir algo.', 5, 10),
('50000000-0000-4000-8000-000000000011', '40000000-0000-4000-8000-000000000017', 'comprension',
 'What does Ms. Clark ask about?', NULL,
 '[{"clave":"a","texto":"Your last job"},{"clave":"b","texto":"Your family"},{"clave":"c","texto":"Your hobbies"}]', '"a"',
 'Ms. Clark dice "tell me about your last job": pregunta por tu último trabajo.', 'Busca la palabra "job".', 5, 10),
('50000000-0000-4000-8000-000000000012', '40000000-0000-4000-8000-000000000018', 'escritura',
 'Complete the sentence: "I have worked here ___ two years."', NULL, NULL, '"for"',
 'Con una duración (two years) se usa "for": "for two years".', 'Se usa para periodos de tiempo, no para fechas.', 5, 10),
('50000000-0000-4000-8000-000000000013', '40000000-0000-4000-8000-000000000020', 'vocabulario',
 'Which word is closest in meaning to ''offer'' in this sentence?', NULL,
 '[{"clave":"a","texto":"propose"},{"clave":"b","texto":"refuse"},{"clave":"c","texto":"forget"}]', '"a"',
 'To offer a job es proponer o ofrecer un puesto de trabajo.', 'Piensa en "ofrecer".', 5, 10),
('50000000-0000-4000-8000-000000000014', '40000000-0000-4000-8000-000000000021', 'comprension',
 'Put the words in order to answer Ms. Clark.', NULL,
 '[{"clave":"1","texto":"start"},{"clave":"2","texto":"I"},{"clave":"3","texto":"Monday"},{"clave":"4","texto":"on"},{"clave":"5","texto":"can"}]',
 '["2","5","1","4","3"]',
 'El orden correcto es "I can start on Monday".', 'La oración empieza con "I".', 5, 15)
ON CONFLICT DO NOTHING;

-- Banco de preguntas de la prueba de nivel: 2 por nivel MCER
INSERT INTO preguntas_nivel (id, nivel_mcer, tipo, enunciado, contexto, audio_url, opciones, respuesta_correcta) VALUES
('60000000-0000-4000-8000-000000000001', 'A1', 'vocabulario', 'Choose the correct word: "She ___ a student."', NULL, NULL,
 '[{"clave":"a","texto":"am"},{"clave":"b","texto":"is"},{"clave":"c","texto":"are"}]', '"b"'),
('60000000-0000-4000-8000-000000000002', 'A1', 'vocabulario', 'What is the opposite of "big"?', NULL, NULL,
 '[{"clave":"a","texto":"small"},{"clave":"b","texto":"tall"},{"clave":"c","texto":"new"}]', '"a"'),
('60000000-0000-4000-8000-000000000003', 'A2', 'vocabulario', 'Choose the correct word: "Yesterday I ___ to the market."', NULL, NULL,
 '[{"clave":"a","texto":"go"},{"clave":"b","texto":"went"},{"clave":"c","texto":"going"}]', '"b"'),
('60000000-0000-4000-8000-000000000004', 'A2', 'vocabulario', 'What does "deadline" mean?', NULL, NULL,
 '[{"clave":"a","texto":"fecha límite"},{"clave":"b","texto":"sueldo"},{"clave":"c","texto":"reunión"}]', '"a"'),
('60000000-0000-4000-8000-000000000005', 'B1', 'vocabulario', 'Choose the correct option: "If it rains tomorrow, we ___ at home."', NULL, NULL,
 '[{"clave":"a","texto":"stay"},{"clave":"b","texto":"will stay"},{"clave":"c","texto":"stayed"}]', '"b"'),
('60000000-0000-4000-8000-000000000006', 'B1', 'comprension', 'How did Tom get to work today?',
 'Tom usually takes the bus to work, but today his car is fixed, so he drove.', NULL,
 '[{"clave":"a","texto":"By bus"},{"clave":"b","texto":"By car"},{"clave":"c","texto":"On foot"}]', '"b"'),
('60000000-0000-4000-8000-000000000007', 'B2', 'vocabulario', 'Choose the correct option: "She said she ___ the report by Friday."', NULL, NULL,
 '[{"clave":"a","texto":"finishes"},{"clave":"b","texto":"will finish"},{"clave":"c","texto":"would finish"}]', '"c"'),
('60000000-0000-4000-8000-000000000008', 'B2', 'vocabulario', 'Which word is closest in meaning to "reluctant"?', NULL, NULL,
 '[{"clave":"a","texto":"unwilling"},{"clave":"b","texto":"eager"},{"clave":"c","texto":"careless"}]', '"a"'),
('60000000-0000-4000-8000-000000000009', 'C1', 'vocabulario', 'Choose the correct option: "Had I known about the delay, I ___ earlier."', NULL, NULL,
 '[{"clave":"a","texto":"would leave"},{"clave":"b","texto":"would have left"},{"clave":"c","texto":"left"}]', '"b"'),
('60000000-0000-4000-8000-000000000010', 'C1', 'comprension', 'Which sentence is correct?', NULL, NULL,
 '[{"clave":"a","texto":"Hardly had we arrived when it started raining."},{"clave":"b","texto":"Hardly we had arrived when it started raining."},{"clave":"c","texto":"Hardly we arrived when had it started raining."}]', '"a"'),
('60000000-0000-4000-8000-000000000011', 'C2', 'vocabulario', 'Choose the best word: "The ruling was so ___ that no appeal was possible."', NULL, NULL,
 '[{"clave":"a","texto":"unequivocal"},{"clave":"b","texto":"tentative"},{"clave":"c","texto":"negligible"}]', '"a"'),
('60000000-0000-4000-8000-000000000012', 'C2', 'comprension', 'Which sentence uses the subjunctive correctly?', NULL, NULL,
 '[{"clave":"a","texto":"I suggest that he be present."},{"clave":"b","texto":"I suggest that he is present."},{"clave":"c","texto":"I suggest that he will be present."}]', '"a"')
ON CONFLICT DO NOTHING;

-- =====================================================================
-- progreso y gamificación
-- =====================================================================

CREATE TABLE IF NOT EXISTS progreso_capitulo (
    estudiante_id UUID NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
    capitulo_id UUID NOT NULL REFERENCES capitulos(id) ON DELETE CASCADE,
    estado VARCHAR(12) NOT NULL DEFAULT 'disponible'
        CHECK (estado IN ('bloqueado', 'disponible', 'en_curso', 'completado')),
    escena_actual INTEGER CHECK (escena_actual >= 1),           
    partida INTEGER NOT NULL DEFAULT 0,                          
    puntaje INTEGER CHECK (puntaje BETWEEN 0 AND 100),          
    estrellas INTEGER CHECK (estrellas BETWEEN 1 AND 3),         
    completado_en TIMESTAMP WITH TIME ZONE,                      
    iniciado_en TIMESTAMP WITH TIME ZONE,                        
    tiempo_total_segundos INTEGER NOT NULL DEFAULT 0,            
    PRIMARY KEY (estudiante_id, capitulo_id)
);

CREATE TABLE IF NOT EXISTS intentos_actividad (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    estudiante_id UUID NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
    actividad_id UUID NOT NULL REFERENCES actividades(id) ON DELETE CASCADE,
    capitulo_id UUID NOT NULL REFERENCES capitulos(id) ON DELETE CASCADE,
    partida INTEGER NOT NULL,
    respuesta JSONB NOT NULL,
    es_correcta BOOLEAN NOT NULL,
    uso_pista BOOLEAN NOT NULL DEFAULT FALSE,
    numero_intento INTEGER NOT NULL CHECK (numero_intento >= 1),
    fecha TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_intentos_partida ON intentos_actividad(estudiante_id, capitulo_id, partida);

-- Pistas que ya pagó el estudiante
CREATE TABLE IF NOT EXISTS pistas_compradas (
    estudiante_id UUID NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
    actividad_id UUID NOT NULL REFERENCES actividades(id) ON DELETE CASCADE,
    costo INTEGER NOT NULL CHECK (costo >= 0),
    fecha TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (estudiante_id, actividad_id)
);

CREATE TABLE IF NOT EXISTS insignias (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nombre VARCHAR(60) NOT NULL,
    descripcion VARCHAR(200) NOT NULL,
    criterio VARCHAR(40) UNIQUE NOT NULL,
    icono_url TEXT NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0)                
);

-- Logros del diagrama de clases: une un estudiante con una insignia
CREATE TABLE IF NOT EXISTS logros (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    estudiante_id UUID NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
    insignia_id UUID NOT NULL REFERENCES insignias(id) ON DELETE CASCADE,
    fecha_obtencion TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (estudiante_id, insignia_id)
);

-- Insignias (gamificacion revisa los criterios al finalizar un capítulo)
INSERT INTO insignias (nombre, descripcion, criterio, icono_url, xp) VALUES
    ('Primer capítulo', 'Aprueba tu primer capítulo.', 'PRIMER_CAPITULO', 'https://api.iconify.design/twemoji/open-book.svg', 20),
    ('Lector constante', 'Aprueba 3 capítulos.', 'TRES_CAPITULOS', 'https://api.iconify.design/twemoji/books.svg', 50),
    ('Puntaje perfecto', 'Termina un capítulo con 100 puntos.', 'PUNTAJE_PERFECTO', 'https://api.iconify.design/twemoji/bullseye.svg', 30),
    ('Sin ayuda', 'Aprueba un capítulo sin pedir pistas.', 'SIN_PISTAS', 'https://api.iconify.design/twemoji/flexed-biceps.svg', 20),
    ('En racha', 'Practica 3 días seguidos.', 'RACHA_3_DIAS', 'https://api.iconify.design/twemoji/fire.svg', 30),
    ('Constancia', 'Practica 7 días seguidos.', 'RACHA_7_DIAS', 'https://api.iconify.design/twemoji/calendar.svg', 70),
    ('500 XP', 'Junta 500 puntos de experiencia.', 'XP_500', 'https://api.iconify.design/twemoji/star.svg', 0)
ON CONFLICT (criterio) DO NOTHING;


-- =====================================================================
-- grupos
-- =====================================================================

-- Un grupo es una sección de clase de un docente (RN-07). Los estudiantes entran con codigo_invitacion.
CREATE TABLE IF NOT EXISTS grupos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nombre VARCHAR(80) NOT NULL,
    seccion VARCHAR(40),
    codigo_invitacion CHAR(6) UNIQUE NOT NULL,
    docente_id UUID NOT NULL REFERENCES docentes(id) ON DELETE CASCADE,
    creado_en TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Un estudiante puede estar en varios grupos (RN-07)
CREATE TABLE IF NOT EXISTS grupo_estudiantes (
    grupo_id UUID NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
    estudiante_id UUID NOT NULL REFERENCES estudiantes(id) ON DELETE CASCADE,
    unido_en TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (grupo_id, estudiante_id)
);

-- Une un grupo con un capítulo y una fecha límite; no se repite el mismo capítulo en un grupo
CREATE TABLE IF NOT EXISTS asignaciones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    grupo_id UUID NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
    capitulo_id UUID NOT NULL REFERENCES capitulos(id) ON DELETE CASCADE,
    fecha_limite TIMESTAMP WITH TIME ZONE NOT NULL,
    fecha_creacion TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (grupo_id, capitulo_id)
);

CREATE INDEX IF NOT EXISTS idx_grupos_docente ON grupos(docente_id);
CREATE INDEX IF NOT EXISTS idx_grupo_estudiantes_estudiante ON grupo_estudiantes(estudiante_id);
CREATE INDEX IF NOT EXISTS idx_asignaciones_grupo ON asignaciones(grupo_id);


-- =====================================================================
-- notificaciones (versión simple: solo avisos dentro de la web)
-- =====================================================================

-- Un aviso para un usuario. Hoy el único tipo es 'asignacion_nueva' (el docente asignó un capítulo).
-- "datos" guarda referencias al recurso (grupoId, capituloId, fechaLimite...) para que la web pueda abrirlo.
CREATE TABLE IF NOT EXISTS notificaciones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo VARCHAR(40) NOT NULL CHECK (tipo IN ('asignacion_nueva')),
    titulo VARCHAR(120) NOT NULL,
    mensaje TEXT,
    datos JSONB NOT NULL DEFAULT '{}'::jsonb,
    leida BOOLEAN NOT NULL DEFAULT FALSE,
    creada_en TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notificaciones_usuario ON notificaciones(usuario_id, creada_en DESC);
