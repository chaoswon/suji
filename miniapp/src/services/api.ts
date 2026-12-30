import Taro from '@tarojs/taro'

export const AUTH_TOKEN_KEY = 'suji_auth_token'

const API_BASE = process.env.TARO_APP_API_BASE || ''

export interface ApiUser {
  id: string
  openId?: string
  phone?: string | null
  nickname?: string | null
  avatarUrl?: string | null
  profile?: ApiProfile | null
  goal?: ApiGoal | null
}

export interface ApiProfile {
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | null
  age?: number | null
  heightCm?: number | null
  trainingPhase?: 'BEGINNER' | 'BUILDING' | 'CUTTING' | 'RECOMP' | 'MAINTAINING' | null
  note?: string | null
}

export interface ApiGoal {
  goalType: 'FAT_LOSS' | 'MUSCLE_GAIN' | 'SHAPING' | 'STRENGTH' | 'MAINTAIN'
  targetWeightKg?: number | null
  targetBodyFat?: number | null
  targetWaistCm?: number | null
  targetCycleDays?: number | null
  startDate?: string | null
  endDate?: string | null
}

export interface ApiBodyRecord {
  id: string
  recordDate: string
  heightCm?: number | null
  weightKg?: number | null
  bodyFatRate?: number | null
  chestCm?: number | null
  waistCm?: number | null
  hipCm?: number | null
  armCm?: number | null
  thighCm?: number | null
  note?: string | null
}

export interface ApiExerciseSet {
  id: string
  setIndex: number
  weightKg?: number | null
  reps?: number | null
}

export interface ApiTrainingExercise {
  id: string
  name: string
  equipment?: string | null
  bodyPart?: string | null
  bestWeightKg?: number | null
  totalVolume?: number | null
  sets: ApiExerciseSet[]
}

export interface ApiTrainingSession {
  id: string
  sessionDate: string
  bodyPart: string
  note?: string | null
  totalVolume?: number | null
  exercises: ApiTrainingExercise[]
}

interface PaginatedResponse<T> {
  items: T[]
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  data?: unknown
  token?: string | null
}

function getErrorMessage(statusCode: number, data: unknown): string {
  if (data && typeof data === 'object' && 'message' in data) {
    const message = (data as { message?: unknown }).message
    if (typeof message === 'string') {
      return message
    }
    if (Array.isArray(message)) {
      return message.join('、')
    }
  }
  return `请求失败（${statusCode}）`
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!API_BASE) {
    throw new Error('API 地址未配置')
  }

  const token = options.token ?? Taro.getStorageSync(AUTH_TOKEN_KEY) ?? null
  const response = await Taro.request<T>({
    url: `${API_BASE}${path}`,
    method: options.method ?? 'GET',
    data: options.data,
    header: token ? { Authorization: `Bearer ${token}` } : undefined,
  })

  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw new Error(getErrorMessage(response.statusCode, response.data))
  }

  return response.data
}

export function saveAuthToken(token: string): void {
  Taro.setStorageSync(AUTH_TOKEN_KEY, token)
}

export function clearAuthToken(): void {
  Taro.removeStorageSync(AUTH_TOKEN_KEY)
}

export async function loginWithWechat(): Promise<{ token: string; user: ApiUser }> {
  const loginResult = await Taro.login()
  if (!loginResult.code) {
    throw new Error('微信登录未取得 code')
  }

  const result = await request<{ token: string; user: ApiUser }>('/auth/wechat/login', {
    method: 'POST',
    data: { code: loginResult.code },
    token: null,
  })
  saveAuthToken(result.token)
  return result
}

export function getCurrentUser(): Promise<ApiUser> {
  return request<ApiUser>('/auth/me')
}

export function upsertProfile(data: Record<string, unknown>): Promise<ApiUser> {
  return request<ApiUser>('/users/profile', { method: 'PUT', data })
}

export function upsertGoal(data: Record<string, unknown>): Promise<ApiGoal> {
  return request<ApiGoal>('/users/goal', { method: 'PUT', data })
}

export async function listBodyRecords(): Promise<ApiBodyRecord[]> {
  const result = await request<PaginatedResponse<ApiBodyRecord>>('/body-records?page=1&pageSize=100')
  return result.items
}

export function createBodyRecord(data: Record<string, unknown>): Promise<ApiBodyRecord> {
  return request<ApiBodyRecord>('/body-records', { method: 'POST', data })
}

export function updateBodyRecord(id: string, data: Record<string, unknown>): Promise<ApiBodyRecord> {
  return request<ApiBodyRecord>(`/body-records/${id}`, { method: 'PATCH', data })
}

export function deleteBodyRecord(id: string): Promise<ApiBodyRecord> {
  return request<ApiBodyRecord>(`/body-records/${id}`, { method: 'DELETE' })
}

export async function listTrainingSessions(): Promise<ApiTrainingSession[]> {
  const result = await request<PaginatedResponse<ApiTrainingSession>>('/training/sessions?page=1&pageSize=100')
  return result.items
}

export function createTrainingSession(data: Record<string, unknown>): Promise<ApiTrainingSession> {
  return request<ApiTrainingSession>('/training/sessions', { method: 'POST', data })
}

export function deleteTrainingSession(id: string): Promise<ApiTrainingSession> {
  return request<ApiTrainingSession>(`/training/sessions/${id}`, { method: 'DELETE' })
}
