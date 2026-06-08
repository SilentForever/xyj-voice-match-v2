// 预置数据：词表 + 8 角色 + 参考文本
import type { Category, Voice } from "./types";

export const REFERENCE_TEXT = "春日的风拂过山岗，桃花瓣轻轻落在溪水里，远处传来几声鸟鸣。";

export const PRESET_TAGS: { tag: string; category: Category }[] = [
  { tag: "响度大", category: "loudness" },
  { tag: "响度中", category: "loudness" },
  { tag: "响度小", category: "loudness" },
  { tag: "音调高", category: "pitch" },
  { tag: "音调中", category: "pitch" },
  { tag: "音调低", category: "pitch" },
  { tag: "音调极高", category: "pitch" },
  { tag: "音色尖锐", category: "timbre" },
  { tag: "音色明亮", category: "timbre" },
  { tag: "音色清脆", category: "timbre" },
  { tag: "音色穿透力强", category: "timbre" },
  { tag: "音色柔和", category: "timbre" },
  { tag: "音色圆润", category: "timbre" },
  { tag: "音色沉稳", category: "timbre" },
  { tag: "音色字正腔圆", category: "timbre" },
  { tag: "音色低沉", category: "timbre" },
  { tag: "音色浑厚", category: "timbre" },
  { tag: "音色略带鼻音", category: "timbre" },
  { tag: "音色厚重", category: "timbre" },
  { tag: "音色质感沉稳", category: "timbre" },
  { tag: "音色威严", category: "timbre" },
  { tag: "音色庄重", category: "timbre" },
  { tag: "音色平稳", category: "timbre" },
  { tag: "音色略带官腔", category: "timbre" },
  { tag: "音色端庄", category: "timbre" },
  { tag: "音色空灵", category: "timbre" },
  { tag: "音色舒缓平和", category: "timbre" },
  { tag: "音色稚嫩", category: "timbre" },
  { tag: "音色温婉", category: "timbre" },
];

export const PRESET_VOICES: Omit<Voice, "id" | "created_at">[] = [
  { name_cn: "孙悟空", name_en: "Wukong", avatar_url: null, features: ["响度大", "音调高", "音色尖锐", "音色明亮", "音色清脆", "音色穿透力强"] },
  { name_cn: "唐僧", name_en: "Tangseng", avatar_url: null, features: ["响度小", "音调中", "音色柔和", "音色圆润", "音色沉稳", "音色字正腔圆"] },
  { name_cn: "猪八戒", name_en: "Bajie", avatar_url: null, features: ["响度中", "音调低", "音色低沉", "音色圆润", "音色浑厚", "音色略带鼻音"] },
  { name_cn: "沙僧", name_en: "Shaseng", avatar_url: null, features: ["响度中", "音调低", "音色低沉", "音色柔和", "音色厚重", "音色质感沉稳"] },
  { name_cn: "玉皇大帝", name_en: "Yuhuangdadi", avatar_url: null, features: ["响度中", "音调中", "音色威严", "音色庄重", "音色平稳", "音色略带官腔"] },
  { name_cn: "观音", name_en: "Guanyin", avatar_url: null, features: ["响度中", "音调中", "音色柔和", "音色端庄", "音色空灵", "音色舒缓平和"] },
  { name_cn: "哪吒", name_en: "Nezha", avatar_url: null, features: ["响度大", "音调极高", "音色稚嫩", "音色尖锐", "音色清脆", "音色穿透力强"] },
  { name_cn: "女儿国国王", name_en: "Nverguoguowang", avatar_url: null, features: ["响度中", "音调高", "音色柔和", "音色端庄", "音色圆润", "音色温婉"] },
];
