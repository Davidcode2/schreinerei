import { useEffect, useState } from "react"
import { formatLocalDateKey, startOfLocalWeek } from "@/lib/utils"

export function initialCalendarWeek(now: Date): Date {
  const start = startOfLocalWeek(now)
  if (now.getDay() === 0 || now.getDay() === 6) start.setDate(start.getDate() + 7)
  return start
}

export function isPastDay(day: Date, now: Date): boolean {
  return formatLocalDateKey(day) < formatLocalDateKey(now)
}

export function isPastSlot(day: Date, hour: number, now: Date): boolean {
  const start = new Date(day)
  start.setHours(hour, 0, 0, 0)
  return start.getTime() < now.getTime()
}

export function useCalendarNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const update = () => setNow(new Date())
    const timer = window.setInterval(update, 1000)
    document.addEventListener("visibilitychange", update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", update)
    }
  }, [])
  return now
}
