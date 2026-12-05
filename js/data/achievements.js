// SPDX-License-Identifier: GPL-3.0-or-later · Copyright (C) 2026 baguadoramirez
// Logros: 200 retos calculados a partir del historial, con la fecha real en que se consiguieron.
// Se recorre el formato guardado tal cual.

import * as DataFormat from './dataformat.js';
import { plainText } from './text.js';

/** tier: 1 bronce · 2 plata · 3 oro. */
const A = (id, cat, icon, name, desc, stat, target, tier = 1) => ({ id, cat, icon, name, desc, stat, target, tier });

export const CATEGORIES = [
  ['constancia', 'Constancia'], ['rachas', 'Rachas'], ['meses', 'Meses'], ['habitos', 'Hábitos'], ['series', 'Series'],
  ['reps', 'Repeticiones'], ['volumen', 'Volumen'], ['records', 'Récords'], ['fuerza', 'Fuerza'], ['variedad', 'Variedad'],
  ['programas', 'Programas'], ['isometricos', 'Isométricos'], ['cardio', 'Cardio'], ['valoracion', 'Valoración'], ['tecnologia', 'Tecnología'],
];

export const ALL = [
  A("s1", "constancia", "👟", "Primer paso", "Guarda tu primera sesión", "sessions", 1),
  A("s5", "constancia", "🌱", "Arranque", "Guarda 5 sesiones", "sessions", 5),
  A("s10", "constancia", "🔟", "Diez de diez", "Guarda 10 sesiones", "sessions", 10),
  A("s25", "constancia", "📅", "Costumbre", "Guarda 25 sesiones", "sessions", 25),
  A("s50", "constancia", "🧱", "Medio centenar", "Guarda 50 sesiones", "sessions", 50, 2),
  A("s75", "constancia", "🏗️", "Constructor", "Guarda 75 sesiones", "sessions", 75, 2),
  A("s100", "constancia", "💯", "Centenario", "Guarda 100 sesiones", "sessions", 100, 2),
  A("s150", "constancia", "🪨", "Roca", "Guarda 150 sesiones", "sessions", 150, 2),
  A("s200", "constancia", "⛰️", "Doscientos", "Guarda 200 sesiones", "sessions", 200, 3),
  A("s250", "constancia", "🏔️", "Cumbre", "Guarda 250 sesiones", "sessions", 250, 3),
  A("s300", "constancia", "🛡️", "Espartano", "Guarda 300 sesiones", "sessions", 300, 3),
  A("s365", "constancia", "🌍", "Una vuelta al sol", "Guarda 365 sesiones", "sessions", 365, 3),
  A("s500", "constancia", "👑", "Leyenda", "Guarda 500 sesiones", "sessions", 500, 3),
  A("wk2", "rachas", "🔗", "Dos semanas", "Entrena 2 semanas seguidas", "weekStreak", 2),
  A("wk4", "rachas", "🔥", "Un mes sin fallar", "Entrena 4 semanas seguidas", "weekStreak", 4),
  A("wk8", "rachas", "⚡", "Dos meses en racha", "Entrena 8 semanas seguidas", "weekStreak", 8, 2),
  A("wk12", "rachas", "🌟", "Trimestre perfecto", "Entrena 12 semanas seguidas", "weekStreak", 12, 2),
  A("wk26", "rachas", "🚀", "Medio año", "Entrena 26 semanas seguidas", "weekStreak", 26, 3),
  A("wk52", "rachas", "🏆", "Año imparable", "Entrena 52 semanas seguidas", "weekStreak", 52, 3),
  A("week3", "rachas", "3️⃣", "Semana de tres", "Haz 3 sesiones en una misma semana", "maxWeekSessions", 3),
  A("week4", "rachas", "4️⃣", "Semana de cuatro", "Haz 4 sesiones en una misma semana", "maxWeekSessions", 4, 2),
  A("m8", "meses", "🗓️", "Mes activo", "Haz 8 sesiones en un mes", "maxMonthSessions", 8),
  A("m12", "meses", "📆", "Mes intenso", "Haz 12 sesiones en un mes", "maxMonthSessions", 12, 2),
  A("m16", "meses", "🌋", "Mes volcánico", "Haz 16 sesiones en un mes", "maxMonthSessions", 16, 3),
  A("ms6", "meses", "🧭", "Seis meses seguidos", "Entrena todos los meses durante 6 meses", "monthStreak", 6, 2),
  A("ms12", "meses", "🌐", "Un año entero", "Entrena todos los meses durante 12 meses", "monthStreak", 12, 3),
  A("d2", "habitos", "✌️", "Doble jornada", "Entrena 2 días seguidos", "dayStreak", 2),
  A("d3", "habitos", "🔁", "Triplete", "Entrena 3 días seguidos", "dayStreak", 3, 2),
  A("we10", "habitos", "🛋️", "Fin de semana activo", "Entrena 10 veces en sábado o domingo", "weekendSessions", 10),
  A("newyear", "habitos", "🎆", "Año nuevo, vida nueva", "Entrena un 1 de enero", "newYear", 1, 2),
  A("comeback", "habitos", "🦅", "El regreso", "Vuelve a entrenar tras 14 días o más sin hacerlo", "comebacks", 1),
  A("anniv", "habitos", "🎂", "Aniversario", "Sigue entrenando un año después de tu primera sesión", "spanDays", 365, 3),
  A("set100", "series", "✅", "Cien series", "Completa 100 series", "sets", 100),
  A("set500", "series", "📈", "Quinientas series", "Completa 500 series", "sets", 500),
  A("set1000", "series", "🧮", "Mil series", "Completa 1.000 series", "sets", 1000, 2),
  A("set2500", "series", "🏋️", "2.500 series", "Completa 2.500 series", "sets", 2500, 2),
  A("set5000", "series", "🏛️", "5.000 series", "Completa 5.000 series", "sets", 5000, 3),
  A("set10000", "series", "🗿", "10.000 series", "Completa 10.000 series", "sets", 10000, 3),
  A("ss25", "series", "⏳", "Sesión larga", "Haz 25 series en una sesión", "maxSessionSets", 25, 2),
  A("ss35", "series", "🕰️", "Maratón de hierro", "Haz 35 series en una sesión", "maxSessionSets", 35, 3),
  A("r1000", "reps", "🔢", "Mil repeticiones", "Suma 1.000 repeticiones", "reps", 1000),
  A("r10000", "reps", "♾️", "Diez mil repeticiones", "Suma 10.000 repeticiones", "reps", 10000, 2),
  A("r50000", "reps", "🌀", "Cincuenta mil", "Suma 50.000 repeticiones", "reps", 50000, 3),
  A("v100", "volumen", "⚖️", "100 toneladas", "Mueve 100 t en total", "volumeT", 100),
  A("v500", "volumen", "🚛", "500 toneladas", "Mueve 500 t en total", "volumeT", 500, 2),
  A("v1000", "volumen", "🚢", "Mil toneladas", "Mueve 1.000 t en total", "volumeT", 1000, 3),
  A("sv5", "volumen", "📦", "Sesión de 5 t", "Mueve 5 t en una sesión", "maxSessionVolumeT", 5),
  A("sv10", "volumen", "🏗️", "Sesión de 10 t", "Mueve 10 t en una sesión", "maxSessionVolumeT", 10, 2),
  A("sv15", "volumen", "🏭", "Sesión de 15 t", "Mueve 15 t en una sesión", "maxSessionVolumeT", 15, 3),
  A("rec1", "records", "🥇", "Primer récord", "Supera tu mejor marca en un ejercicio", "records", 1),
  A("rec10", "records", "🎯", "Diez récords", "Bate 10 récords", "records", 10),
  A("rec25", "records", "🏅", "Coleccionista", "Bate 25 récords", "records", 25, 2),
  A("rec50", "records", "🎖️", "Cincuenta récords", "Bate 50 récords", "records", 50, 2),
  A("rec100", "records", "👑", "Rey de los récords", "Bate 100 récords", "records", 100, 3),
  A("recm5", "records", "💥", "Mes de récords", "Bate 5 récords en un mismo mes", "maxMonthRecords", 5, 2),
  A("w100", "fuerza", "💪", "Tres cifras", "Haz una serie con 100 kg o más", "maxWeight", 100, 2),
  A("w200", "fuerza", "🦍", "Doscientos", "Haz una serie con 200 kg o más", "maxWeight", 200, 3),
  A("pu1", "fuerza", "🧗", "Sin ayuda", "Registra dominadas sin asistencia", "pullupSessions", 1),
  A("pu10", "fuerza", "🔝", "Diez arriba", "Haz 10 dominadas en una serie", "maxPullupReps", 10, 3),
  A("puw", "fuerza", "🎒", "Dominadas lastradas", "Haz dominadas con lastre", "weightedPullups", 1, 3),
  A("dipw", "fuerza", "⛓️", "Fondos lastrados", "Haz fondos con lastre", "weightedDips", 1, 2),
  A("lp2x", "fuerza", "🦵", "Doble de ti", "Mueve en prensa el doble de tu peso corporal", "legPressRatio", 2, 2),
  A("ex10", "variedad", "🧩", "Repertorio", "Haz 10 ejercicios distintos", "exercises", 10),
  A("ex25", "variedad", "🗂️", "Catálogo", "Haz 25 ejercicios distintos", "exercises", 25),
  A("ex50", "variedad", "📚", "Enciclopedia", "Haz 50 ejercicios distintos", "exercises", 50, 2),
  A("ex75", "variedad", "🧠", "Erudito", "Haz 75 ejercicios distintos", "exercises", 75, 3),
  A("ex100", "variedad", "🌌", "Lo he probado todo", "Haz 100 ejercicios distintos", "exercises", 100, 3),
  A("groups", "variedad", "🧍", "Cuerpo completo", "Trabaja pecho, espalda, hombros, brazos, piernas y core en una semana", "allGroupsWeek", 1),
  A("explore", "variedad", "🔭", "Explorador", "Prueba 5 ejercicios nuevos en un mismo mes", "maxMonthNewExercises", 5, 2),
  A("fb", "programas", "🔄", "Full Body completo", "Haz las Full Body A, B, C y D en una misma semana", "fullBodyWeek", 1, 2),
  A("ppl", "programas", "🧬", "Programa completo", "Haz las 4 sesiones A–D del Push/Pull/Legs en una misma semana", "pplWeek", 1, 2),
  A("rt10", "programas", "📌", "Fiel a la rutina", "Repite una misma rutina 10 veces", "maxRoutineCount", 10),
  A("rt25", "programas", "🗜️", "Disciplina", "Repite una misma rutina 25 veces", "maxRoutineCount", 25, 2),
  A("custom", "programas", "📐", "Arquitecto", "Crea una rutina propia", "customRoutines", 1),
  A("iso1", "isometricos", "🧘", "Quieto ahí", "Registra tu primer isométrico", "isoSessions", 1),
  A("iso10m", "isometricos", "⏱️", "Diez minutos de tensión", "Acumula 10 minutos en isométricos", "isoMinutes", 10),
  A("iso60m", "isometricos", "🕐", "Una hora de tensión", "Acumula 60 minutos en isométricos", "isoMinutes", 60, 3),
  A("plank60", "isometricos", "🪵", "Minuto de plancha", "Aguanta 60 s en una plancha", "maxPlank", 60),
  A("plank120", "isometricos", "🧱", "Plancha de acero", "Aguanta 2 minutos en una plancha", "maxPlank", 120, 2),
  A("hang60", "isometricos", "🐒", "Colgado un minuto", "Aguanta 60 s colgado de la barra", "maxHang", 60, 2),
  A("isow", "isometricos", "🏋️‍♂️", "Tensión con peso", "Haz un isométrico con lastre", "loadedIso", 1),
  A("c1", "cardio", "❤️", "Primer cardio", "Registra tu primera sesión de cardio", "cardioSessions", 1),
  A("c60", "cardio", "🚣", "Una hora de cardio", "Acumula 60 minutos de cardio", "cardioMinutes", 60),
  A("c300", "cardio", "🚴", "Cinco horas", "Acumula 300 minutos de cardio", "cardioMinutes", 300, 2),
  A("c1000", "cardio", "🏃", "Mil minutos", "Acumula 1.000 minutos de cardio", "cardioMinutes", 1000, 3),
  A("sens10", "valoracion", "📝", "Me escucho", "Valora 10 sesiones", "ratedSessions", 10),
  A("sens50", "valoracion", "🔎", "Autoconocimiento", "Valora 50 sesiones", "ratedSessions", 50, 2),
  A("perfect", "valoracion", "🌈", "Sesión de 10", "Valora una sesión con un 10", "perfectSessions", 1),
  A("great10", "valoracion", "😄", "Racha de buenas", "Valora 10 sesiones con 8 o más", "greatSessions", 10, 2),
  A("weight10", "valoracion", "⚖️", "Báscula al día", "Registra tu peso corporal 10 veces", "weightLogged", 10),
  A("comment10", "valoracion", "💬", "Diario de entreno", "Escribe un comentario en 10 sesiones", "commentSessions", 10),
  A("rir100", "valoracion", "🎚️", "Lectura del esfuerzo", "Apunta el RIR en 100 series", "rirSets", 100, 2),
  A("fail1", "valoracion", "🔥", "Hasta el fallo", "Lleva una serie al fallo", "failureSets", 1),
  A("fail50", "valoracion", "☠️", "Sin miedo al fallo", "Lleva 50 series al fallo", "failureSets", 50, 2),
  A("hr1", "tecnologia", "⌚", "Conectado", "Guarda una sesión con pulsaciones del reloj", "hrSessions", 1),
  A("hr10", "tecnologia", "📡", "Pulso constante", "Guarda 10 sesiones con pulsaciones", "hrSessions", 10, 2),
  A("test1", "tecnologia", "📱", "Laboratorio", "Haz un test con los sensores del móvil", "tests", 1),
  A("test10", "tecnologia", "🧪", "Científico", "Haz 10 tests con los sensores", "tests", 10, 2),
  A("testpu", "tecnologia", "🧗‍♂️", "Dominadas medidas", "Haz un test de dominadas con los sensores", "pullupTests", 1),
  A("testpa", "tecnologia", "🎯", "Pallof medido", "Haz un test de Pallof con los sensores", "pallofTests", 1),
  A("s400", "constancia", "🏰", "Fortaleza", "Guarda 400 sesiones", "sessions", 400, 3),
  A("s600", "constancia", "🌠", "Seiscientos", "Guarda 600 sesiones", "sessions", 600, 3),
  A("s750", "constancia", "🪐", "Órbita", "Guarda 750 sesiones", "sessions", 750, 3),
  A("s1000", "constancia", "🐉", "Mil batallas", "Guarda 1.000 sesiones", "sessions", 1000, 3),
  A("y50", "constancia", "📗", "Año de 50", "Haz 50 sesiones en un mismo año", "maxYearSessions", 50),
  A("y100", "constancia", "📘", "Año de 100", "Haz 100 sesiones en un mismo año", "maxYearSessions", 100, 2),
  A("wk3", "rachas", "🧶", "Tres semanas", "Entrena 3 semanas seguidas", "weekStreak", 3),
  A("wk6", "rachas", "🕯️", "Seis semanas", "Entrena 6 semanas seguidas", "weekStreak", 6),
  A("wk16", "rachas", "🌊", "Cuatro meses en racha", "Entrena 16 semanas seguidas", "weekStreak", 16, 2),
  A("wk20", "rachas", "🌪️", "Veinte semanas", "Entrena 20 semanas seguidas", "weekStreak", 20, 2),
  A("wk39", "rachas", "☄️", "Tres trimestres", "Entrena 39 semanas seguidas", "weekStreak", 39, 3),
  A("wk78", "rachas", "🌞", "Año y medio", "Entrena 78 semanas seguidas", "weekStreak", 78, 3),
  A("week5", "rachas", "5️⃣", "Semana de cinco", "Haz 5 sesiones en una misma semana", "maxWeekSessions", 5, 2),
  A("week6", "rachas", "6️⃣", "Semana de seis", "Haz 6 sesiones en una misma semana", "maxWeekSessions", 6, 3),
  A("m4", "meses", "🌙", "Un mes en marcha", "Haz 4 sesiones en un mes", "maxMonthSessions", 4),
  A("m20", "meses", "🌕", "Mes legendario", "Haz 20 sesiones en un mes", "maxMonthSessions", 20, 3),
  A("ms3", "meses", "🍂", "Una estación", "Entrena todos los meses durante 3 meses", "monthStreak", 3),
  A("ms18", "meses", "🎑", "Año y medio sin fallar un mes", "Entrena todos los meses durante 18 meses", "monthStreak", 18, 3),
  A("ms24", "meses", "🎇", "Dos años sin fallar un mes", "Entrena todos los meses durante 24 meses", "monthStreak", 24, 3),
  A("am12", "meses", "🗃️", "Doce meses activos", "Entrena en 12 meses distintos", "activeMonths", 12, 2),
  A("am24", "meses", "🗄️", "Veinticuatro meses activos", "Entrena en 24 meses distintos", "activeMonths", 24, 3),
  A("d4", "habitos", "🍀", "Cuatro días seguidos", "Entrena 4 días seguidos", "dayStreak", 4, 2),
  A("d5", "habitos", "🖐️", "Cinco días seguidos", "Entrena 5 días seguidos", "dayStreak", 5, 3),
  A("we25", "habitos", "🏖️", "Findes de hierro", "Entrena 25 veces en sábado o domingo", "weekendSessions", 25, 2),
  A("we50", "habitos", "🎡", "El finde es mío", "Entrena 50 veces en sábado o domingo", "weekendSessions", 50, 3),
  A("mon10", "habitos", "☕", "Lunes sin excusas", "Entrena 10 lunes", "mondaySessions", 10),
  A("fri10", "habitos", "🍻", "Viernes de hierro", "Entrena 10 viernes", "fridaySessions", 10),
  A("alldays", "habitos", "🗓️", "Todos los días valen", "Entrena al menos una vez cada día de la semana (de lunes a domingo)", "weekdaysCovered", 7),
  A("comeback3", "habitos", "🔄", "Siempre vuelvo", "Vuelve a entrenar 3 veces tras parones de 14 días o más", "comebacks", 3, 2),
  A("anniv2", "habitos", "🎉", "Segundo aniversario", "Sigue entrenando dos años después de tu primera sesión", "spanDays", 730, 3),
  A("xmas", "habitos", "🎄", "Turrón quemado", "Entrena en Nochebuena, Navidad o Nochevieja", "holidaySessions", 1, 2),
  A("summer", "habitos", "☀️", "Verano activo", "Haz 8 sesiones en un mismo agosto", "maxAugustSessions", 8, 2),
  A("set250", "series", "☑️", "250 series", "Completa 250 series", "sets", 250),
  A("set750", "series", "📊", "750 series", "Completa 750 series", "sets", 750),
  A("set1500", "series", "🧰", "1.500 series", "Completa 1.500 series", "sets", 1500, 2),
  A("set7500", "series", "🏯", "7.500 series", "Completa 7.500 series", "sets", 7500, 3),
  A("ss15", "series", "⌛", "Sesión completa", "Haz 15 series en una sesión", "maxSessionSets", 15),
  A("ss20", "series", "🧭", "Sesión de veinte", "Haz 20 series en una sesión", "maxSessionSets", 20),
  A("ss45", "series", "🌋", "Sin fin", "Haz 45 series en una sesión", "maxSessionSets", 45, 3),
  A("r500", "reps", "5️⃣", "Quinientas repeticiones", "Suma 500 repeticiones", "reps", 500),
  A("r2500", "reps", "🔣", "2.500 repeticiones", "Suma 2.500 repeticiones", "reps", 2500),
  A("r5000", "reps", "🎰", "5.000 repeticiones", "Suma 5.000 repeticiones", "reps", 5000, 2),
  A("r25000", "reps", "🌀", "25.000 repeticiones", "Suma 25.000 repeticiones", "reps", 25000, 3),
  A("sr300", "reps", "🔄", "Sesión de 300", "Suma 300 repeticiones en una sesión", "maxSessionReps", 300, 2),
  A("sr500", "reps", "🌪️", "Sesión de 500", "Suma 500 repeticiones en una sesión", "maxSessionReps", 500, 3),
  A("mr20", "reps", "🔁", "Serie de veinte", "Haz una serie de 20 repeticiones", "maxSetReps", 20),
  A("mr30", "reps", "🧨", "Serie de treinta", "Haz una serie de 30 repeticiones", "maxSetReps", 30, 2),
  A("mr50", "reps", "🎆", "Serie de cincuenta", "Haz una serie de 50 repeticiones", "maxSetReps", 50, 3),
  A("v10", "volumen", "🪶", "Diez toneladas", "Mueve 10 t en total", "volumeT", 10),
  A("v50", "volumen", "🛻", "Cincuenta toneladas", "Mueve 50 t en total", "volumeT", 50),
  A("v250", "volumen", "🚚", "250 toneladas", "Mueve 250 t en total", "volumeT", 250, 2),
  A("v2500", "volumen", "🛳️", "2.500 toneladas", "Mueve 2.500 t en total", "volumeT", 2500, 3),
  A("sv2", "volumen", "🎒", "Sesión de 2 t", "Mueve 2 t en una sesión", "maxSessionVolumeT", 2),
  A("sv20", "volumen", "🏗️", "Sesión de 20 t", "Mueve 20 t en una sesión", "maxSessionVolumeT", 20, 3),
  A("mv25", "volumen", "📦", "Mes de 25 t", "Mueve 25 t en un mismo mes", "maxMonthVolumeT", 25),
  A("mv50", "volumen", "🚂", "Mes de 50 t", "Mueve 50 t en un mismo mes", "maxMonthVolumeT", 50, 2),
  A("rec3", "records", "🥉", "Tres récords", "Bate 3 récords", "records", 3),
  A("rec5", "records", "🥈", "Cinco récords", "Bate 5 récords", "records", 5),
  A("rec250", "records", "🌟", "Imparable", "Bate 250 récords", "records", 250, 3),
  A("recm10", "records", "💫", "Mes histórico", "Bate 10 récords en un mismo mes", "maxMonthRecords", 10, 3),
  A("recs3", "records", "🎇", "Día de récords", "Bate 3 récords en una misma sesión", "maxSessionRecords", 3, 2),
  A("recs5", "records", "🌠", "Sesión perfecta", "Bate 5 récords en una misma sesión", "maxSessionRecords", 5, 3),
  A("recex10", "records", "🗺️", "Mejora en todo", "Bate récords en 10 ejercicios distintos", "recordExercises", 10, 2),
  A("w60", "fuerza", "🪨", "Sesenta", "Haz una serie con 60 kg o más", "maxWeight", 60),
  A("w80", "fuerza", "⚓", "Ochenta", "Haz una serie con 80 kg o más", "maxWeight", 80),
  A("w140", "fuerza", "🦬", "Ciento cuarenta", "Haz una serie con 140 kg o más", "maxWeight", 140, 2),
  A("w160", "fuerza", "🐘", "Ciento sesenta", "Haz una serie con 160 kg o más", "maxWeight", 160, 3),
  A("lp3x", "fuerza", "🦿", "Triple de ti", "Mueve en prensa el triple de tu peso corporal", "legPressRatio", 3, 3),
  A("pu5", "fuerza", "🖐️", "Cinco arriba", "Haz 5 dominadas sin asistencia en una serie", "maxPullupReps", 5, 2),
  A("pu15", "fuerza", "🦅", "Quince arriba", "Haz 15 dominadas sin asistencia en una serie", "maxPullupReps", 15, 3),
  A("dip10", "fuerza", "🤸", "Diez fondos", "Haz 10 fondos en paralelas en una serie", "maxDipReps", 10),
  A("dip20", "fuerza", "🦾", "Veinte fondos", "Haz 20 fondos en paralelas en una serie", "maxDipReps", 20, 2),
  A("benchbw", "fuerza", "🛏️", "Tu peso en banca", "Haz press de banca con tu peso corporal", "benchRatio", 1, 3),
  A("ex5", "variedad", "🎲", "Primeros pasos", "Haz 5 ejercicios distintos", "exercises", 5),
  A("ex125", "variedad", "🧬", "Maestro del catálogo", "Haz 125 ejercicios distintos", "exercises", 125, 3),
  A("allg10", "variedad", "🧍‍♂️", "Equilibrio", "Trabaja los 6 grupos principales en 10 semanas distintas", "allGroupsWeeks", 10, 2),
  A("legs25", "variedad", "🍗", "Nunca me salto pierna", "Entrena pierna en 25 sesiones", "legsSessions", 25),
  A("core25", "variedad", "🍫", "Core de acero", "Entrena core en 25 sesiones", "coreSessions", 25),
  A("mastery25", "variedad", "🎓", "Especialista", "Haz un mismo ejercicio en 25 sesiones", "maxExerciseSessions", 25, 2),
  A("rt5", "programas", "📎", "Rutina en marcha", "Repite una misma rutina 5 veces", "maxRoutineCount", 5),
  A("rt50", "programas", "🔩", "Inquebrantable", "Repite una misma rutina 50 veces", "maxRoutineCount", 50, 3),
  A("fbw4", "programas", "♻️", "Ciclo Full Body", "Completa la Full Body A–D en 4 semanas distintas", "fullBodyWeeks", 4, 3),
  A("pplw4", "programas", "🧪", "Ciclo Push/Pull/Legs", "Completa el Push/Pull/Legs A–D en 4 semanas distintas", "pplWeeks", 4, 3),
  A("custom3", "programas", "🏛️", "Urbanista", "Crea 3 rutinas propias", "customRoutines", 3, 2),
  A("iso25", "isometricos", "🗻", "Tensión habitual", "Haz isométricos en 25 sesiones", "isoSessions", 25, 2),
  A("iso300m", "isometricos", "🌄", "Cinco horas de tensión", "Acumula 300 minutos en isométricos", "isoMinutes", 300, 3),
  A("plank180", "isometricos", "🧊", "Plancha eterna", "Aguanta 3 minutos en una plancha", "maxPlank", 180, 3),
  A("c25", "cardio", "🫀", "Cardio de costumbre", "Haz cardio en 25 sesiones", "cardioSessions", 25, 2),
  A("clong", "cardio", "🛶", "Fondo", "Haz 45 minutos seguidos de cardio", "maxCardioSet", 45, 2),
  A("sens100", "valoracion", "📒", "Cien valoraciones", "Valora 100 sesiones", "ratedSessions", 100, 3),
  A("great25", "valoracion", "🤩", "Me siento bien", "Valora 25 sesiones con 8 o más", "greatSessions", 25, 2),
  A("weight50", "valoracion", "📉", "Seguimiento del peso", "Registra tu peso corporal 50 veces", "weightLogged", 50, 2),
  A("rir500", "valoracion", "🎛️", "Esfuerzo medido", "Apunta el RIR en 500 series", "rirSets", 500, 3),
  A("fail10", "valoracion", "🧯", "Diez al límite", "Lleva 10 series al fallo", "failureSets", 10),
  A("painfree20", "valoracion", "🩹", "Sin dolor", "Termina 20 sesiones sin dolor", "painFreeSessions", 20),
  A("hr25", "tecnologia", "📶", "Siempre con reloj", "Guarda 25 sesiones con pulsaciones", "hrSessions", 25, 3),
  A("hrhigh", "tecnologia", "💓", "Corazón a tope", "Termina una sesión con una media de 130 ppm o más", "maxHrAvg", 130, 2),
  A("test25", "tecnologia", "🔬", "Investigador", "Haz 25 tests con los sensores", "tests", 25, 3),
  A("pocket1", "tecnologia", "👖", "En el bolsillo", "Mide una serie con el contador de bolsillo", "pocketSets", 1),
  A("pocket25", "tecnologia", "📟", "Contador fiel", "Mide 25 series con el contador de bolsillo", "pocketSets", 25, 2),
];

/** El catálogo 1 son los 100 primeros; los del 2 ya conseguidos se registran sin avisar. */
export const CATALOG_SIZES = [100, 200];

// ---------- Utilidades con la semántica de JS de la web original ----------

const raw = (json, key) => (json && typeof json === 'object' && json[key] !== undefined && json[key] !== null ? json[key] : null);

/** parseFloat: el número del principio del texto (sin coma decimal). */
export function parseFloatJs(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const m = /^\s*([+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)/.exec(String(value));
  return m ? Number(m[1]) : null;
}
const numberOrNull = (v) => (v === null || v === '' ? null : parseFloatJs(v));
function parseIntJs(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? Math.trunc(value) : null;
  const m = /^\s*([+-]?\d+)/.exec(String(value));
  return m ? Number(m[1]) : null;
}
const truthy = (v) => (typeof v === 'number' ? v !== 0 && !Number.isNaN(v) : !!v);
const str = (v) => (truthy(v) ? String(v) : '');
const isWarmup = (ex) => { const v = raw(ex, 'calentamiento'); return v === true || v === 'true'; };
const setsOf = (ex) => (Array.isArray(ex.sets) ? ex.sets : Array.isArray(ex.series) ? ex.series : []).map((s) => (s && typeof s === 'object' ? s : {}));
const nameOf = (ex) => (typeof ex.nombre === 'string' ? ex.nombre : '');

const isIsometric = (ex, catalog) => raw(ex, 'tipo') === 'isometrico' || catalog.template(nameOf(ex))?.isometric === true;
function typeOf(ex, catalog) {
  if (isIsometric(ex, catalog)) return 'isometric';
  const t = catalog.template(nameOf(ex));
  const muscle = str(raw(ex, 'musculo')) || str(raw(ex, 'grupo')) || (t?.muscle ?? '') || (t?.group ?? '');
  return muscle.toLowerCase() === 'cardio' ? 'cardio' : 'strength';
}
function isCardio(ex, catalog) {
  if (isIsometric(ex, catalog)) return false;
  const group = str(raw(ex, 'grupo')) || (catalog.template(nameOf(ex))?.group ?? '');
  if (group.toLowerCase() === 'cardio') return true;
  const list = setsOf(ex);
  return list.length > 0 && list.every((s) => numberOrNull(raw(s, 'tiempo') ?? raw(s, 'time')) !== null && numberOrNull(raw(s, 'reps') ?? raw(s, 'repeticiones')) === null);
}
function loadMode(ex, catalog) {
  const saved = raw(ex, 'cargaCorporal');
  const lm = catalog.template(nameOf(ex))?.loadMode;
  const mode = saved !== null ? String(saved) : lm === 'ADD' ? 'sumar' : lm === 'SUBTRACT' ? 'restar' : '';
  return mode === 'sumar' || mode === 'restar' ? mode : '';
}

/** 1RM estimado de la mejor serie. */
function bestPerformance(ex, bodyWeight, catalog) {
  if (isWarmup(ex) || isCardio(ex, catalog) || isIsometric(ex, catalog)) return null;
  const mode = loadMode(ex, catalog);
  let best = null;
  for (const s of setsOf(ex)) {
    const reps = numberOrNull(raw(s, 'reps') ?? raw(s, 'repeticiones'));
    const external = numberOrNull(raw(s, 'peso') ?? raw(s, 'weight'));
    const load = !mode ? external : bodyWeight === null ? null : mode === 'sumar' ? bodyWeight + (external ?? 0) : external === null ? null : Math.max(0, bodyWeight - external);
    if (reps !== null && reps > 0 && load !== null) best = Math.max(best ?? -Infinity, load * (1 + reps / 30));
  }
  return best;
}

const bodyWeightOf = (session) => { const s = raw(session, 'sensations'); return numberOrNull(raw(s, 'weight') ?? raw(s, 'peso') ?? raw(s, 'pes')); };

/** El peso de la sesión o el de la sesión más reciente anterior (o del mismo día). */
function nearestBodyWeight(session, sessions) {
  const own = bodyWeightOf(session);
  if (own !== null) return own;
  const target = String(session.date).slice(0, 10);
  let nearest = null;
  let nearestTime = null;
  for (const c of sessions) {
    const w = bodyWeightOf(c);
    if (w === null) continue;
    const time = String(c.date).slice(0, 10);
    if (time > target || (nearestTime !== null && time <= nearestTime)) continue;
    nearest = w;
    nearestTime = time;
  }
  return nearest;
}

const ROUTINE_LABELS = {
  'Día 1 – Tren superior (tirón + pecho secundario)': 'Día 1 – Tren superior (tirón)',
  'Día 2 – Tren superior (empuje + hombro y brazos)': 'Día 2 – Tren superior (empuje)',
};
function routineLabel(session) {
  const week = str(raw(session, 'week')).trim();
  const day = str(raw(session, 'day')).trim();
  const generic = !day || /sesi[oó]n guardada/i.test(day);
  const dayLabel = ROUTINE_LABELS[day] ?? day;
  if (/^semana\s*\d+$/i.test(week)) return generic ? '' : dayLabel;
  if (week && !generic) return `${week} ${dayLabel}`;
  return week || (generic ? '' : dayLabel);
}

/** Programa y letra ("Full Body C — …" → fullbody/C; "B - Upper (Pull…)" → ppl/B). */
function routineInfo(session) {
  const label = plainText(`${str(raw(session, 'week'))} ${str(raw(session, 'day'))}`);
  const m = /(?:^|full\s*body\s*|[^a-z])([abcd])\s*[—–-]/.exec(label);
  if (!m) return null;
  if (label.includes('full body') || label.includes('fullbody')) return ['fullbody', m[1]];
  if (/upper|lower|push|pull|legs/.test(label)) return ['ppl', m[1]];
  return null;
}

const MAIN_GROUPS = ['Pecho', 'Espalda', 'Hombros', 'Brazos', 'Piernas', 'Core'];
const epochDay = (iso) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86400000;
const inc = (map, key, by = 1) => { const v = (map.get(key) ?? 0) + by; map.set(key, v); return v; };

/**
 * Recorre las sesiones en orden y devuelve, para cada logro, { achievement, value, date } (date:
 * cuándo se alcanzó, o null). [data]: las claves de la copia (tests, bolsillo y rutinas propias).
 */
export function evaluate(history, data, userKey, catalog, today = new Date().toISOString().slice(0, 10)) {
  const sessions = (Array.isArray(history) ? history : [])
    .filter((s) => s && typeof s === 'object' && /^\d{4}-\d{2}-\d{2}/.test(String(s.date ?? '')))
    .sort((a, b) => (String(a.date) < String(b.date) ? -1 : String(a.date) > String(b.date) ? 1 : 0));
  const st = new Map();
  const get = (k) => st.get(k) ?? 0;
  const set = (k, v) => st.set(k, v);
  const add = (k, v = 1) => st.set(k, get(k) + v);
  const max = (k, v) => st.set(k, Math.max(get(k), v));
  const reached = new Map();
  const check = (date) => { for (const a of ALL) if (!reached.has(a.id) && get(a.stat) >= a.target) reached.set(a.id, date); };

  const days = new Set();
  const weekCounts = new Map(); const monthCounts = new Map(); const monthRecords = new Map(); const monthNew = new Map();
  const weekGroups = new Map(); const weekLetters = new Map(); const completeWeeks = new Set(); const routineCounts = new Map();
  const bestByExercise = new Map(); const seenExercises = new Set();
  let firstDay = null; let lastDay = null; let lastWeek = null; let lastMonth = null; let weekRun = 0; let monthRun = 0;
  const yearCounts = new Map(); const augustCounts = new Map(); const monthVolume = new Map(); const weekdays = new Set();
  const recordNames = new Set(); const exerciseSessions = new Map(); const fullGroupWeeks = new Set();

  for (const session of sessions) {
    const date = String(session.date).slice(0, 10);
    const day = epochDay(date);
    const week = Math.floor((day + 3) / 7); // semanas de lunes a domingo
    const month = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
    const sameDay = days.has(day);
    add('sessions');
    if (!sameDay) {
      if (lastDay !== null && day - lastDay >= 14) add('comebacks');
      days.add(day);
      let run = 1;
      while (days.has(day - run)) run++;
      max('dayStreak', run);
    }
    if (lastWeek === null || week !== lastWeek) {
      weekRun = lastWeek !== null && week === lastWeek + 1 ? (weekRun === 0 ? 1 : weekRun) + 1 : 1;
      lastWeek = week;
    }
    max('weekStreak', Math.max(1, weekRun));
    if (lastMonth === null || month !== lastMonth) {
      monthRun = lastMonth !== null && month === lastMonth + 1 ? (monthRun === 0 ? 1 : monthRun) + 1 : 1;
      lastMonth = month;
    }
    max('monthStreak', Math.max(1, monthRun));
    max('maxWeekSessions', inc(weekCounts, week));
    max('maxMonthSessions', inc(monthCounts, month));
    const weekday = new Date(day * 86400000).getUTCDay(); // 0 = domingo
    if (weekday === 0 || weekday === 6) add('weekendSessions');
    if (weekday === 1) add('mondaySessions');
    if (weekday === 5) add('fridaySessions');
    weekdays.add(weekday);
    set('weekdaysCovered', weekdays.size);
    if (['12-24', '12-25', '12-31'].includes(date.slice(5))) add('holidaySessions');
    const year = date.slice(0, 4);
    max('maxYearSessions', inc(yearCounts, year));
    if (date.slice(5, 7) === '08') max('maxAugustSessions', inc(augustCounts, year));
    set('activeMonths', monthCounts.size);
    if (date.slice(5) === '01-01') set('newYear', 1);
    if (firstDay === null) firstDay = day;
    lastDay = Math.max(lastDay ?? day, day);
    set('spanDays', lastDay - firstDay);

    // Rutinas y programas
    const routine = routineLabel(session);
    if (routine) max('maxRoutineCount', inc(routineCounts, routine));
    const info = routineInfo(session);
    if (info) {
      const [program, letter] = info;
      const key = `${week}|${program}`;
      const letters = weekLetters.get(key) ?? new Set();
      weekLetters.set(key, letters);
      letters.add(letter);
      if (letters.size >= 4 && !completeWeeks.has(key)) {
        completeWeeks.add(key);
        if (program === 'fullbody') { set('fullBodyWeek', 1); add('fullBodyWeeks'); } else { set('pplWeek', 1); add('pplWeeks'); }
      }
    }

    // Valoración y pulsaciones
    const sensations = raw(session, 'sensations') ?? {};
    const general = parseIntJs(raw(sensations, 'general'));
    if (general !== null) {
      add('ratedSessions');
      if (general >= 10) add('perfectSessions');
      if (general >= 8) add('greatSessions');
    }
    if ((parseFloatJs(raw(sensations, 'weight')) ?? 0) > 0) add('weightLogged');
    if (str(raw(sensations, 'comment')).trim()) add('commentSessions');
    const hrAvg = raw(raw(session, 'heartRate'), 'avg');
    if (truthy(hrAvg)) {
      add('hrSessions');
      max('maxHrAvg', parseFloatJs(hrAvg) || 0);
    }
    if (str(raw(sensations, 'pain')).toLowerCase() === 'no') add('painFreeSessions');

    // Ejercicios y series
    const bodyWeight = nearestBodyWeight(session, sessions);
    let sessionSets = 0; let sessionVolume = 0; let isoInSession = false; let cardioInSession = false; let sessionReps = 0; let sessionRecords = 0;
    const sessionGroups = new Set();
    const groupsThisWeek = weekGroups.get(week) ?? new Set();
    weekGroups.set(week, groupsThisWeek);
    const exercises = Array.isArray(session.exercises) ? session.exercises.filter((e) => e && typeof e === 'object') : [];
    for (const ex of exercises) {
      const name = str(raw(ex, 'nombre')) || str(raw(ex, 'name'));
      if (!name || isWarmup(ex)) continue;
      const type = typeOf(ex, catalog);
      const group = catalog.groupOf(name, str(raw(ex, 'musculo')));
      if (group) { groupsThisWeek.add(group); sessionGroups.add(group); }
      if (!seenExercises.has(name)) {
        seenExercises.add(name);
        max('maxMonthNewExercises', inc(monthNew, month));
      }
      const plainName = plainText(name);
      const list = setsOf(ex);
      for (const s of list) {
        const weight = parseFloatJs(raw(s, 'peso'));
        const reps = parseFloatJs(raw(s, 'reps'));
        const seconds = type === 'isometric' ? numberOrNull(raw(s, 'segundos') ?? raw(s, 'tiempo') ?? raw(s, 'reps')) : null;
        const minutes = type === 'cardio' ? parseFloatJs(raw(s, 'tiempo') ?? raw(s, 'reps')) : null;
        const hasData = [weight, reps, seconds, minutes, parseFloatJs(raw(s, 'intensidad'))].some((v) => v !== null && v > 0);
        if (!hasData) continue;
        sessionSets++;
        if (parseFloatJs(raw(s, 'rir')) !== null) add('rirSets');
        if (raw(s, 'fallo') === true || raw(s, 'fallo') === 'true') add('failureSets');
        if (type === 'isometric') {
          isoInSession = true;
          add('isoMinutes', (seconds ?? 0) / 60);
          if ((weight ?? 0) > 0) set('loadedIso', 1);
          if (plainName.includes('plancha')) max('maxPlank', seconds ?? 0);
          if (plainName.includes('colgar')) max('maxHang', seconds ?? 0);
          continue;
        }
        if (type === 'cardio') {
          cardioInSession = true;
          add('cardioMinutes', minutes ?? 0);
          max('maxCardioSet', minutes ?? 0);
          continue;
        }
        if (reps !== null && reps > 0) { add('reps', reps); sessionReps += reps; max('maxSetReps', reps); }
        if (weight !== null && weight > 0) {
          max('maxWeight', weight);
          if (reps !== null && reps > 0) sessionVolume += weight * reps;
        }
        const isPullup = plainName.startsWith('dominadas') && !plainName.includes('asistid');
        if (isPullup && reps !== null && reps > 0) {
          max('maxPullupReps', reps);
          if (weight !== null && weight > 0) set('weightedPullups', 1);
        }
        if (plainName.startsWith('fondos') && (weight ?? 0) > 0 && (reps ?? 0) > 0) set('weightedDips', 1);
        if (plainName.startsWith('fondos en paralelas') && (reps ?? 0) > 0) max('maxDipReps', reps);
        if (/^press (de )?banca/.test(plainName) && !plainName.includes('mancuerna') && (weight ?? 0) > 0 && (bodyWeight ?? 0) > 0) max('benchRatio', weight / bodyWeight);
        if (plainName.startsWith('prensa') && (weight ?? 0) > 0 && (bodyWeight ?? 0) > 0) max('legPressRatio', weight / bodyWeight);
      }
      if (plainName.startsWith('dominadas') && !plainName.includes('asistid') && list.some((x) => (parseFloatJs(raw(x, 'reps')) ?? 0) > 0)) add('pullupSessions');
      if (list.length) max('maxExerciseSessions', inc(exerciseSessions, name));
      // Récord: 1RM estimado mejor que todas las sesiones anteriores de ese ejercicio
      if (type === 'strength') {
        const best = bestPerformance(ex, bodyWeight, catalog);
        if (best !== null && best > 0) {
          const previous = bestByExercise.get(name);
          if (previous !== undefined && best > previous + 0.01) {
            add('records');
            sessionRecords++;
            recordNames.add(name);
            set('recordExercises', recordNames.size);
            max('maxMonthRecords', inc(monthRecords, month));
          }
          bestByExercise.set(name, Math.max(previous ?? 0, best));
        }
      }
    }
    set('exercises', seenExercises.size);
    add('sets', sessionSets);
    add('volumeT', sessionVolume / 1000);
    max('maxSessionSets', sessionSets);
    max('maxSessionVolumeT', sessionVolume / 1000);
    if (isoInSession) add('isoSessions');
    if (cardioInSession) add('cardioSessions');
    if (MAIN_GROUPS.every((g) => groupsThisWeek.has(g))) {
      set('allGroupsWeek', 1);
      fullGroupWeeks.add(week);
      set('allGroupsWeeks', fullGroupWeeks.size);
    }
    max('maxSessionReps', sessionReps);
    max('maxSessionRecords', sessionRecords);
    if (sessionGroups.has('Piernas')) add('legsSessions');
    if (sessionGroups.has('Core')) add('coreSessions');
    max('maxMonthVolumeT', inc(monthVolume, month, sessionVolume / 1000));
    check(date);
  }

  // Fuera del historial: tests y rutinas propias (con su propia fecha)
  const datedCount = (items, stat) => {
    items.map((it) => str(raw(it, 'date'))).filter(Boolean).sort().forEach((d) => { add(stat); check(d.slice(0, 10)); });
  };
  const tests = DataFormat.objects(data, `gym_tests_v1_${userKey}`);
  datedCount(tests, 'tests');
  datedCount(tests.filter((t) => raw(t, 'type') === 'pullups'), 'pullupTests');
  datedCount(tests.filter((t) => raw(t, 'type') === 'pallof'), 'pallofTests');
  datedCount(DataFormat.objects(data, `gym_pocket_v1_${userKey}`), 'pocketSets');
  set('customRoutines', Object.keys(DataFormat.obj(data, `gym_custom_routines_v1_${userKey}`) ?? {}).length);
  check(today); // rutinas propias: sin fecha, cuenta hoy

  return ALL.map((a) => ({ achievement: a, value: get(a.stat), date: reached.get(a.id) ?? null }));
}

/**
 * Logros nuevos frente a los ya registrados. Devuelve { known, catalog, announce, changed }. Sin
 * registro previo se registra todo sin avisar; los del catálogo nuevo que ya se cumplían antes de
 * hoy tampoco se anuncian.
 */
export function unlock(results, stored, storedCatalog, today = new Date().toISOString().slice(0, 10)) {
  const known = stored ? { ...stored } : {};
  const seenCatalog = stored ? (storedCatalog ?? 1) : CATALOG_SIZES.length;
  const firstUnseen = CATALOG_SIZES[seenCatalog - 1] ?? ALL.length;
  const newOnes = results.filter((r) => r.date !== null && !(r.achievement.id in known));
  const announced = newOnes.filter((r) => ALL.findIndex((a) => a.id === r.achievement.id) < firstUnseen || r.date >= today);
  newOnes.forEach((r) => { known[r.achievement.id] = r.date; });
  return { known, catalog: CATALOG_SIZES.length, announce: stored ? announced : [], changed: newOnes.length > 0 || !stored || seenCatalog !== CATALOG_SIZES.length };
}
