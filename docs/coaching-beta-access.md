# Coaching beta access

Apply `20261129000100_require_coach_approval.sql` before deploying the new onboarding. The migration leaves existing coach roles in place and requires approval for new coach roles. Stripe test subscriptions can record seats independently of the approval.

A person can choose **Apply to coach** on the sign-in screen or under **More** in the diary. Existing users can sign in with their Setra login. New users create a login and confirm their email before submitting the request.

## Review and approve requests

In the intended project's Supabase SQL Editor, list pending requests.

```sql
select r.user_id, u.email, r.requested_at
from public.coach_access_requests r
join auth.users u on u.id = r.user_id
where r.approved_at is null
order by r.requested_at;
```

After reviewing the applicant, approve the selected user ID.

```sql
select public.approve_coach_access('REPLACE_WITH_REQUEST_USER_ID'::uuid);
```

The applicant can reload Setra and open **More → Coach Portal**. Approval does not change their personal plan.

Clients use a standard Setra login. A coach searches for their username and sends a coaching invitation. The client accepts under **More → My Coaching** or opens the pending invitation shortcut. A friendship requires a separate request and acceptance. Removing a friend or ending coaching leaves the other relationship in place.
