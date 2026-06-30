import { defineStore } from 'pinia';
import { ref, computed } from 'vue';

/** 发布人条目 */
export interface PublisherEntry {
  name: string;
  phone: string;
  company: string;
}

/** 默认时间范围：最近14天 */
function defaultTimeRange(): [string, string] {
  const now = new Date();
  const s7 = new Date(now.getTime() - 14 * 24 * 3600 * 1000);
  const fmt = (d: Date) =>
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0') +
    ' ' +
    String(d.getHours()).padStart(2, '0') +
    ':' +
    String(d.getMinutes()).padStart(2, '0') +
    ':' +
    String(d.getSeconds()).padStart(2, '0');
  return [fmt(s7), fmt(now)];
}

export const usePublishStore = defineStore('publish', () => {
  /** 文章/产品 */
  const mode = ref<'Article' | 'Product'>('Article');
  /** 栏目ID */
  const typeid = ref('');
  /** 发布人原始文本 */
  const publisherRaw = ref('');
  /** 解析后的发布人列表 */
  const publishers = computed<PublisherEntry[]>(() => {
    return publisherRaw.value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('-');
        return {
          name: parts[0] || '',
          phone: parts[1] || '',
          company: parts[2] || '',
        };
      });
  });
  /** 发布时间范围（默认最近7天） */
  const timeRange = ref<[string, string]>(defaultTimeRange());
  /** 远程图片本地化 */
  const remoteImgLocal = ref(true);
  /** 清除非本站链接 */
  const imgClearLink = ref(true);
  /** 图片URL替换: /imgs/ → https://cdn.phrynus.com/ieimgs/ */
  const imgReplaceFrom = ref('/imgs/');
  const imgReplaceTo = ref('https://cdn.phrynus.com/ieimgs/');
  /** 随机价格范围 [min, max] */
  const priceRange = ref<[number, number]>([20, 99]);
  /** 随机库存范围 */
  const stockRange = ref<[number, number]>([10, 500]);
  /** 随机点击数范围 */
  const clickRange = ref<[number, number]>([100, 999]);
  /** 来源 */
  const origin = ref('网络');
  /** 发布地址 */
  const publishUrl = ref('');
  /** 联系人字段名（自定义） */
  const contactField = ref('lxr');
  /** 联系人电话字段名（自定义） */
  const phoneField = ref('lxrdh');

  /** 随机整数 */
  function randInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /** 随机发布时间 */
  function randTime(): string {
    if (!timeRange.value[0] || !timeRange.value[1]) return '';
    const start = new Date(timeRange.value[0]).getTime();
    const end = new Date(timeRange.value[1]).getTime();
    if (isNaN(start) || isNaN(end)) return '';
    const t = randInt(start, end);
    const d = new Date(t);
    return (
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0') +
      ' ' +
      String(d.getHours()).padStart(2, '0') +
      ':' +
      String(d.getMinutes()).padStart(2, '0') +
      ':' +
      String(d.getSeconds()).padStart(2, '0')
    );
  }

  /** 随机发布人 */
  function randPublisher(): { author: string; contact: string; phone: string } {
    const list = publishers.value;
    if (list.length === 0) return { author: '', contact: '', phone: '' };
    const p = list[randInt(0, list.length - 1)];
    return {
      author: p.company || p.name,
      contact: p.name,
      phone: p.phone,
    };
  }

  /** 替换图片URL */
  function replaceImgUrls(content: string): string {
    if (!imgReplaceFrom.value) return content;
    return content.split(imgReplaceFrom.value).join(imgReplaceTo.value);
  }

  return {
    mode,
    typeid,
    publisherRaw,
    publishers,
    timeRange,
    remoteImgLocal,
    imgClearLink,
    imgReplaceFrom,
    imgReplaceTo,
    priceRange,
    stockRange,
    clickRange,
    origin,
    publishUrl,
    contactField,
    phoneField,
    randInt,
    randTime,
    randPublisher,
    replaceImgUrls,
  };
});
