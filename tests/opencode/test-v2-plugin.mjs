import assert from 'node:assert/strict';
import { test } from 'node:test';
import plugin from '../../.opencode/plugins/superpowers.js';

test('V2 plugin registers skills and injects bootstrap into model context', async () => {
  assert.equal(plugin.id, 'superpowers');
  let skillTransform;
  let contextHook;
  await plugin.setup({
    skill: { transform: async callback => { skillTransform = callback; } },
    session: { hook: async (name, callback) => {
      assert.equal(name, 'context');
      contextHook = callback;
    } },
  });

  const skills = [];
  skillTransform({ add: skill => skills.push(skill) });
  assert.ok(skills.some(skill => skill.id === 'brainstorming'));
  assert.ok(skills.some(skill => skill.id === 'using-superpowers'));
  for (const skill of skills) {
    assert.ok(skill.path.endsWith(`/skills/${skill.id}/SKILL.md`));
    assert.ok(skill.content.length > 0);
  }

  const messages = [
    { type: 'system', text: 'instructions' },
    { type: 'user', text: "Let's make a react todo list" },
  ];
  contextHook({ messages });
  assert.match(messages[1].text, /<EXTREMELY_IMPORTANT>/);
  assert.match(messages[1].text, /using-superpowers skill is already loaded/);
  assert.ok(messages[1].text.endsWith("Let's make a react todo list"));

  const once = messages[1].text;
  contextHook({ messages });
  assert.equal(messages[1].text, once);
  assert.equal(messages[0].text, 'instructions');
});
