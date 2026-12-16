/**
 * 阶段三酒馆级（SillyTavern 范式）AI 聊天适配接口与配置预留
 * 注意：严禁在代码库中硬编码任何 API Key，Key 仅限浏览器本地 localStorage 持久化。
 */

export type AiProviderType = 'openai_compatible' | 'gemini' | 'anthropic' | 'local_ollama';

export interface AiConnectionConfig {
  provider: AiProviderType;
  baseUrl: string;
  model: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  stream: boolean;
}

/** 酒馆式可开关、可排序 Prompt 编排块 */
export interface PromptBlockConfig {
  id: string;
  label: string;
  role: 'system' | 'user' | 'assistant';
  enabled: boolean;
  order: number;
  source:
    | 'static_preset'
    | 'world_bible'
    | 'dynamic_state_snapshot'
    | 'boundary_rules'
    | 'region_rule_card'
    | 'lorebook_triggered'
    | 'memory_archive'
    | 'check_zone_protocol';
  customContent?: string;
}

/** 世界书（Lorebook）关键词/地点触发词条 */
export interface LorebookEntry {
  id: string;
  title: string;
  keywords: string[];
  triggerRegionCodes?: string[];
  priority: number;
  enabled: boolean;
  content: string;
}

/** 单回合聊天楼层（含状态快照回滚锚点） */
export interface ChatFloor {
  id: string;
  floorNumber: number;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  /** 绑定本楼层结算前的轻量化状态快照 JSON，支持酒馆式悔棋/重生成回滚 */
  stateSnapshotJson?: string;
}

/** 尾部隐藏 <check_zone> JSON 结算补丁协议 */
export interface CheckZonePatch {
  timeAdvanceHours?: number;
  epDelta?: number;
  ppDelta?: number;
  heatDelta?: number;
  lubricationDelta?: number;
  corruptionDelta?: number;
  exposureDelta?: number;
  fundsDelta?: number;
  intentResult?: 'executed' | 'refused_by_will' | 'blocked_by_os';
  newShortMemory?: { title: string; content: string };
}
