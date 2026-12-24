# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
React + Vite + TypeScript (user's choice). Backend: Supabase (PostgreSQL and Supabase Auth).

## Users
Staff and managers at many separate companies. Each company has its own workspace.

## Product Purpose
TimePulz is a website for keeping and maintaining timesheets.

## Capabilities and Constraints
- Sign-in uses Google, or email and password. Password reset uses an emailed 6-digit code.
- Anyone can register, and must confirm their email, but an account has no access until a company adds that email.
- Access levels: the TimePulz owner creates companies and appoints super admins, and can't see a company's other people. Super admins run their company. Admins manage regular users and approve. Users see Scheduling, Timesheets and Punch clock.
- Before a company is used, its super admin sets it up: kind of business, line of business, hierarchy, then who approves. TimePulz suggests a hierarchy for common industries, and all of it can be changed. Until then, its other people see that it is being set up.
- A company marked as a test by the owner can be cleared and set up again. Its people stay and move to positions with the same access. Real companies can't be cleared.
- Each company defines its own positions. A position carries one access level.
- Approval steps are set per position and per request type (timesheets, time off, schedule changes) by super admins. Each step goes to the nearest person above the requester who holds that position. A super admin covers absences and gaps. Nobody approves their own request. Requests already sent keep the steps they started with.
- One email belongs to one company for now.
- Undecided: whether someone can belong to more than one company, the email sender for launch (Gmail is for testing).

## Brand Commitments
- Name: TimePulz. The logo is original to this project.
- Reference images supplied by the user (kept local, not published) set the visual feel. The palette is deliberately TimePulz's own: indigo and apricot.

## Evidence on Hand
No customers, testimonials, or usage figures exist. Do not invent any.
