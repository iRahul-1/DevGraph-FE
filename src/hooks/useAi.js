import { useMutation } from '@tanstack/react-query'
import { askAdvice } from '../api/ai.js'

/**
 * A mutation rather than a query: the question is user input, responses take 2-10s, and a
 * 503 AI_UNAVAILABLE must be retryable from the panel without disturbing the rest of the app.
 */
export const useAskAdvice = () =>
  useMutation({
    mutationFn: (question) => askAdvice(question),
    retry: false,
  })
