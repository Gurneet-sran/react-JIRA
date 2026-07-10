import type { Task } from '../types/task'

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => a.position - b.position)
}

export function groupTasksByStatus(tasks: Task[]): Record<Task['status'], Task[]> {
  const grouped: Record<Task['status'], Task[]> = {
    todo: [],
    in_progress: [],
    done: [],
  }

  for (const task of sortTasks(tasks)) {
    grouped[task.status].push(task)
  }

  return grouped
}
