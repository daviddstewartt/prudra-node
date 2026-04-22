/**
 * Organisation, account, and subscription types.
 * All resources in Prudra are scoped to an Organisation.
 */

export type OrganisationType = 'personal' | 'company';
export type OrganisationRole = 'owner' | 'admin' | 'member';
export type SubscriptionPlan = 'hobby' | 'pro' | 'enterprise';
export type SubscriptionStatus = 'active' | 'past_due' | 'cancelled';

export interface Account {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
}

export interface Organisation {
  id: string;
  name: string;
  type: OrganisationType;
  /** Account.id of the organisation owner */
  ownerId: string;
  /** Set when a Stripe subscription is created */
  stripeCustomerId: string | null;
  createdAt: string;
}

export interface OrganisationMember {
  accountId: string;
  organisationId: string;
  role: OrganisationRole;
  joinedAt: string;
}

export interface Subscription {
  id: string;
  organisationId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  stripeSubscriptionId: string | null;
  stripeCustomerId: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
}

export interface OrganisationWithSubscription extends Organisation {
  subscription: Subscription;
  memberCount: number;
  /** Current active + persisted vault count */
  activeVaultCount: number;
  /** Bytes across all persisted vaults */
  storageBytesUsed: number;
}
