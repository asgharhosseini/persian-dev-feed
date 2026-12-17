import { resolve } from 'node:path';
import { dataDir } from './db.mjs';
import { shorten } from './sources.mjs';

const model = 'Xenova/m2m100_418M';
let translator;

export async function getTranslator() {
  if (!translator) {
    translator = (async () => {
      const { env, pipeline } = await import('@huggingface/transformers');
      env.cacheDir = resolve(dataDir, 'models');
      env.allowLocalModels = false;
      env.backends.onnx.wasm.numThreads = 2;
      return pipeline('translation', model, { dtype: 'q8', device: 'cpu' });
    })().catch((error) => {
      translator = undefined;
      throw error;
    });
  }
  return translator;
}

function sentences(text) {
  const pieces = [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)].map(({ segment }) => segment.trim());
  return pieces.filter(Boolean).flatMap((piece) => {
    if (piece.length <= 330) return [piece];
    const groups = [];
    let group = '';
    for (const word of piece.split(/\s+/)) {
      if (group && group.length + word.length > 300) {
        groups.push(group);
        group = '';
      }
      group += `${group ? ' ' : ''}${shorten(word, 300)}`;
    }
    if (group) groups.push(group);
    return groups;
  });
}

export async function translatePost(post, translate) {
  async function localize(text) {
    return /\p{Script=Arabic}/u.test(text) ? text : (await translate(text, {
      src_lang: 'en', tgt_lang: 'fa', max_new_tokens: 180, num_beams: 2,
    }))[0]?.translation_text?.trim();
  }
  const title = post.category === 'github' ? post.title : await localize(post.title);
  const body = [];
  for (const paragraph of post.excerpt.split(/\n\s*\n/).filter(Boolean)) {
    const parts = [];
    for (const segment of sentences(paragraph)) parts.push(await localize(segment));
    if (parts.some((part) => !part)) return null;
    body.push(parts.join(' '));
  }
  if (!title || !/\p{Script=Arabic}/u.test([title, ...body].join(' '))) return null;
  return JSON.stringify({ title, body: body.join('\n\n'), originalTitle: post.title, originalExcerpt: post.excerpt });
}

if (process.argv[2] === '--download-model') {
  const translate = await getTranslator();
  const result = await translate('The news reader is ready.', { src_lang: 'en', tgt_lang: 'fa', max_new_tokens: 40 });
  console.log(result[0].translation_text);
}
