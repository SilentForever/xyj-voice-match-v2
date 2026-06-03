// 种子数据：首次启动时把 28 词 + 7 角色入库
import {
  createTag,
  createVoice,
  getAllTags,
  getAllVoices,
} from "./db.js";
import { PRESET_TAGS, PRESET_VOICES } from "./seed-data.js";

export function seedIfEmpty() {
  if (getAllTags().length === 0) {
    for (const t of PRESET_TAGS) createTag(t.tag, t.category);
  }
  if (getAllVoices().length === 0) {
    for (const v of PRESET_VOICES) createVoice(v);
  }
}
