import type { VocabItem, VocabTopic } from '../types';
import { CORE_VERBS_VOCAB } from './vocab/coreVerbs';
import { SPOKEN_VERBS_DAILY_VOCAB } from './vocab/spokenVerbsDaily';
import { CORE_ADJECTIVES_VOCAB } from './vocab/coreAdjectives';
import { EVERYDAY_BASICS_VOCAB } from './vocab/everydayBasics';
import { SPOKEN_EXPRESSIONS_VOCAB } from './vocab/spokenExpressions';
import { HOME_OBJECTS_VOCAB } from './vocab/homeObjects';
import { PEOPLE_LIFE_VOCAB } from './vocab/peopleLife';
import { LIFE_SOCIETY_REALITIES_VOCAB } from './vocab/lifeSocietyRealities';
import { NATURE_WEATHER_VOCAB } from './vocab/natureWeather';
import { DAILY_FOOD_CITY_VOCAB } from './vocab/dailyFoodCity';
import { SHOPPING_KITCHEN_EVERYDAY_VOCAB } from './vocab/shoppingKitchenEveryday';
import { TRAVEL_SPORTS_HEALTH_VOCAB } from './vocab/travelSportsHealth';
import { DAILY_VOCAB } from './vocab/daily';
import { FOOD_VOCAB } from './vocab/food';
import { TRAVEL_VOCAB } from './vocab/travel';
import { WORK_STUDY_VOCAB } from './vocab/workStudy';
import { PEOPLE_EMOTIONS_VOCAB } from './vocab/peopleEmotions';
import { HEALTH_BODY_VOCAB } from './vocab/healthBody';
import { CITY_SHOPPING_VOCAB } from './vocab/cityShopping';
import { SOCIETY_CULTURE_VOCAB } from './vocab/societyCulture';
import { ADVERBS_CONNECTORS_VOCAB } from './vocab/adverbsConnectors';
import { THINKING_ACADEMIC_VOCAB } from './vocab/thinkingAcademic';
import { IDIOMS_EXPRESSIONS_VOCAB } from './vocab/idiomsExpressions';
import { ECONOMY_LAW_TECH_VOCAB } from './vocab/economyLawTech';

export const VOCAB_TOPICS: VocabTopic[] = [
  'Базовые глаголы речи',
  'Разговорные глаголы и действия',
  'Базовые прилагательные',
  'Числа, время и разговорные фразы',
  'Живая речь, наречия и звукоподражания',
  'Дом, одежда и вещи',
  'Люди, семья и цифровой быт',
  'Общение, быт, учёба и медиа',
  'Природа, погода и животные',
  'Корейская еда, город и быт',
  'Покупки, кафе, кухня и сервис',
  'Спорт, поездки и самочувствие',
  'Повседневность и быт',
  'Еда и кухня',
  'Путешествия и транспорт',
  'Работа и учёба',
  'Отношения и эмоции',
  'Здоровье и тело',
  'Город и покупки',
  'Общество и культура',
  'Наречия и связки TOPIK II',
  'Мышление, наука и карьера',
  'Идиомы и выражения',
  'Экономика, право и технологии',
];

export const VOCABULARY: VocabItem[] = [
  ...CORE_VERBS_VOCAB,
  ...SPOKEN_VERBS_DAILY_VOCAB,
  ...CORE_ADJECTIVES_VOCAB,
  ...EVERYDAY_BASICS_VOCAB,
  ...SPOKEN_EXPRESSIONS_VOCAB,
  ...HOME_OBJECTS_VOCAB,
  ...PEOPLE_LIFE_VOCAB,
  ...LIFE_SOCIETY_REALITIES_VOCAB,
  ...NATURE_WEATHER_VOCAB,
  ...DAILY_FOOD_CITY_VOCAB,
  ...SHOPPING_KITCHEN_EVERYDAY_VOCAB,
  ...TRAVEL_SPORTS_HEALTH_VOCAB,
  ...DAILY_VOCAB,
  ...FOOD_VOCAB,
  ...TRAVEL_VOCAB,
  ...WORK_STUDY_VOCAB,
  ...PEOPLE_EMOTIONS_VOCAB,
  ...HEALTH_BODY_VOCAB,
  ...CITY_SHOPPING_VOCAB,
  ...SOCIETY_CULTURE_VOCAB,
  ...ADVERBS_CONNECTORS_VOCAB,
  ...THINKING_ACADEMIC_VOCAB,
  ...IDIOMS_EXPRESSIONS_VOCAB,
  ...ECONOMY_LAW_TECH_VOCAB,
];

export const VOCAB_BY_ID: Record<string, VocabItem> = Object.fromEntries(
  VOCABULARY.map((item) => [item.id, item])
);
