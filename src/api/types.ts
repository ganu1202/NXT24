// Purpose: TypeScript types inferred from the Zod schemas, so types and validation can never drift apart.
import type { z } from 'zod'
import type {
  categoryIdSchema,
  employeeSchema,
  guildEventSchema,
  guildRequestInputSchema,
  guildRequestSchema,
  guildSchema,
  membershipSchema,
  requestStatusSchema,
} from './schemas'

export type CategoryId = z.infer<typeof categoryIdSchema>
export type Employee = z.infer<typeof employeeSchema>
export type Guild = z.infer<typeof guildSchema>
export type Membership = z.infer<typeof membershipSchema>
export type GuildEvent = z.infer<typeof guildEventSchema>
export type RequestStatus = z.infer<typeof requestStatusSchema>
export type GuildRequestInput = z.infer<typeof guildRequestInputSchema>
export type GuildRequest = z.infer<typeof guildRequestSchema>
