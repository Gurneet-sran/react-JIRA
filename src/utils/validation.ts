import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
} from '../constants/columns'
import type { TaskInput } from '../types/task'

export interface ValidationErrors {
  title?: string
  description?: string
}

export interface ValidationResult {
  valid: boolean
  errors: ValidationErrors
}

export function validateTaskInput(input: TaskInput): ValidationResult {
  const errors: ValidationErrors = {}

  if (!input.title.trim()) {
    errors.title = 'This field is required!'
  } else if (input.title.length > TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`
  }

  if (input.description.length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer.`
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}
