/// <reference types="jest" />
import { buildChatPrompt, ChatAnswerError, parseChatAnswer } from './chat-mode';

const reply = `Here is the analysis:
\`\`\`json
{
  "isFood": true,
  "title": "Khao man gai",
  "titleLocal": “ข้าวมันไก่”,
  "cuisine": "tha",
  "slotGuess": "lunch",
  "items": [
    { "name": "Chicken rice", "nameLocal": "ข้าวมัน", "grams": "220 g", "kcalPer100": 180, "proteinPer100": 3.5, "carbsPer100": 30, "fatPer100": 5, "fiberPer100": 0.5, "sugarPer100": 0, "sodiumMgPer100": 300, "confidence": 0.8, "hidden": false },
    { "name": "Poached chicken", "grams": 110, "kcalPer100": 180, "proteinPer100": 25, "carbsPer100": 0, "fatPer100": 8.5, "confidence": 0.7, "hidden": "false" },
    { "name": "", "grams": 50 },
  ],
  "notes": "Sauce not counted."
}
\`\`\`
Enjoy your meal!`;

describe('chat mode', () => {
  it('builds a prompt with the context and the JSON keys', () => {
    const p = buildChatPrompt('Plate: Dinner plate, flat, 26 cm across.');
    expect(p).toContain('26 cm');
    expect(p).toContain('kcalPer100');
    expect(p).toContain('THA');
  });

  it('reads a fenced reply with extra text, smart quotes, string numbers and trailing commas', () => {
    const a = parseChatAnswer(reply);
    expect(a.title).toBe('Khao man gai');
    expect(a.titleLocal).toBe('ข้าวมันไก่');
    expect(a.cuisine).toBe('THA');
    expect(a.slotGuess).toBe('lunch');
    expect(a.items).toHaveLength(2);
    expect(a.items[0].grams).toBe(220);
    expect(a.items[1].fiberPer100).toBe(0);
    expect(a.items[1].hidden).toBe(false);
  });

  it('accepts a bare JSON reply and falls back on unknown codes', () => {
    const a = parseChatAnswer('{"isFood":true,"title":"Taco","cuisine":"XYZ","slotGuess":"brunch","items":[{"name":"Taco","grams":120,"kcalPer100":220}]}');
    expect(a.cuisine).toBe('OTH');
    expect(a.slotGuess).toBe('unknown');
    expect(a.items[0].confidence).toBeGreaterThan(0);
  });

  it('handles a not-food reply', () => {
    expect(parseChatAnswer('{"isFood": false, "items": []}').isFood).toBe(false);
  });

  it('explains what went wrong', () => {
    expect(() => parseChatAnswer('Sorry, I cannot see a photo.')).toThrow(ChatAnswerError);
    expect(() => parseChatAnswer('{"isFood": true, "title": "x"')).toThrow(/cut off|No answer/);
    expect(() => parseChatAnswer('{"isFood": true, "items": []}')).toThrow(/no food items/);
  });
  it('reads numbers written with ranges, units and notes', () => {
    const grams = (g: string) =>
      parseChatAnswer(JSON.stringify({ isFood: true, title: 'Rice', items: [{ name: 'Rice', grams: g, kcalPer100: 130 }] })).items[0].grams;
    expect(grams('~150 g')).toBe(150);
    expect(grams('150–200')).toBe(175);
    expect(grams('150-200 g')).toBe(175);
    expect(grams('about 150 to 200 g')).toBe(175);
    expect(grams('15 g (1 tbsp)')).toBe(15);
    expect(grams('1,200')).toBe(1200);
    expect(grams('150 กรัม')).toBe(150);
    expect(grams('2.5')).toBe(2.5);
  });
  it('never mistakes its own instructions for an answer', () => {
    expect(() => parseChatAnswer(buildChatPrompt('Photo taken at 12:00.'))).toThrow(/instructions/);
  });
});
