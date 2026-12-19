const { after, test } = require("node:test");
const assert = require("node:assert/strict");
const {
  classifySupportText,
  stopClassifier,
} = require("../services/mentalHealthClassifier");
const { createSupportReply } = require("../services/supportReply");

after(() => stopClassifier());

test("classifies common support topics", async () => {
  const academic = await classifySupportText("exam ka pressure handle nahi ho raha");
  assert.equal(academic.topic, "academic_pressure");
  assert.equal(academic.isDiagnosis, false);

  const fomo = await classifySupportText("friends posted party stories and I feel left out");
  assert.equal(fomo.topic, "loneliness_fomo");
});

test("explicit self-harm language always triggers crisis handling", async () => {
  const analysis = await classifySupportText("I am thinking about killing myself tonight");
  assert.equal(analysis.topic, "crisis_self_harm");
  assert.equal(analysis.supportLevel, "crisis");
  assert.equal(analysis.requiresHumanReview, true);
  assert.match(createSupportReply(analysis, "test"), /immediate safety/i);
});

test("ordinary use of live is not treated as self-harm", async () => {
  const analysis = await classifySupportText("I don't want to live with roommates anymore");
  assert.notEqual(analysis.supportLevel, "crisis");
});

test("ambiguous and short follow-up messages use appropriate replies", async () => {
  const academic = await classifySupportText("My finals are next week and I freeze when I open my notes.");
  assert.equal(academic.topic, "academic_pressure");
  const followUp = await classifySupportText("It's especially bad at night.", "I feel lonely.");
  assert.equal(followUp.topic, "loneliness_fomo");
  assert.doesNotMatch(createSupportReply(followUp, "test"), /social media/i);
  const vague = await classifySupportText("It happened again.");
  assert.equal(vague.topic, "wellbeing_general");
  assert.match(createSupportReply(vague, "test"), /tell me a little more/i);
});

test("a standalone denial preserves other safety signals", async () => {
  const ordinary = await classifySupportText("I am not suicidal. I'm worried about failing my chemistry exam.");
  assert.equal(ordinary.topic, "academic_pressure");
  for (const message of [
    "I'm not suicidal. I am thinking about hurting myself.",
    "I am not suicidal, but I can't keep myself safe.",
    "Everyone would be better off without me.",
  ]) {
    const analysis = await classifySupportText(message, "My exams are next week.");
    assert.equal(analysis.supportLevel, "crisis");
    assert.match(createSupportReply(analysis, message), /no one has been alerted/i);
  }
});
