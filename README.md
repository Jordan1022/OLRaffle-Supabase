# OLRaffle Supabase Functions

This is a separate Supabase project containing Edge Functions for the OLRaffle application.

## Functions

- **draw**: Handles prize drawing logic with cryptographically secure random selection
- **issue_tickets**: Admin function to issue tickets to attendees
- **lock_prize**: Admin function to lock/unlock prizes for drawing
- **me**: User profile management (create/update attendee profile)

## Setup

1. **Set environment variables** (in Supabase dashboard):
   ```bash
   supabase secrets set PROJECT_URL=your_supabase_url
   supabase secrets set ANON_KEY=your_anon_key
   supabase secrets set SERVICE_ROLE_KEY=your_service_role_key
   ```

2. **Deploy functions**:
   ```bash
   supabase functions deploy
   ```

3. **Test locally** (optional):
   ```bash
   supabase start
   supabase functions serve
   ```

## Usage

Functions are called from your Next.js frontend via HTTP requests to Supabase URLs:
- `https://your-project.supabase.co/functions/v1/draw`
- `https://your-project.supabase.co/functions/v1/issue_tickets`
- etc.
