import { supabase } from './supabase'

export type ResultRelease = {
  attempt_id: string
  exam_id: string
  exam_title: string
  results_publish_at: string
}

/** Fired on window when results of an exam I took come out. */
export const RESULTS_RELEASED_EVENT = 'hmgs:results-released'
export type ResultsReleasedDetail = { examId: string }

/** Live exams I took whose results come out soon or came out today. */
export async function getMyResultReleases(): Promise<{ serverNow: string; items: ResultRelease[] }> {
  const { data, error } = await supabase.rpc('get_my_result_releases')
  if (error) throw error
  const value = data as { server_now: string; items: ResultRelease[] }
  return { serverNow: value.server_now, items: value.items ?? [] }
}

const seenKey = (userId: string) => `hmgs.seenResults.${userId}`

/** Attempts whose announcement this user already saw or dismissed. */
export function readSeen(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(seenKey(userId))
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

export function markSeen(userId: string, attemptId: string) {
  const seen = readSeen(userId)
  seen.add(attemptId)
  try {
    localStorage.setItem(seenKey(userId), JSON.stringify([...seen].slice(-50)))
  } catch {
    // private mode: the notice may show again, nothing worse
  }
}
