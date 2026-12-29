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
- Access levels: the TimePulz owner creates companies and appoints super admins, and can't see a company's other people. Super admins run their company. Admins manage regular users and approve. Users see Scheduling, Timesheets, Punch clock, and Approvals & Time Off.
- Before a company is used, its super admin sets it up: its name, kind and line of business, then its general hierarchy. People are placed on the chart afterwards. TimePulz suggests a hierarchy for common industries, and all of it can be changed. Until then, its other people see that it is being set up.
- A company marked as a test by the owner can be cleared and set up again. Its people stay and move to positions with the same access. Real companies can't be cleared.
- Each company defines its own positions. A position carries one access level.
- Positions sit on levels, and several can share one, such as wait staff and bus staff.
- The org chart decides who approves. Requests climb from a person to whoever is directly above them. A super admin sets how many people above must approve (1, 2, 3 or everyone) for each position, and can give one person their own number. It covers timesheets, time off and schedule changes alike, and starts at 1. Admins see the number but can't change it, and nobody sets their own. A super admin covers absences and gaps. Nobody approves their own request. Requests already sent keep the approvers they started with.
- People are placed by dropping a container on the chart: under a manager, onto a level, or between two levels, which can create a new level. Super admins can place anyone; admins can place and move regular users only.
- Anyone can ask for time off: a range of dates, the parts of the day (all four mean full days) and an optional reason. They check it once more before sending, then follow each approval by name. They can cancel until it is decided. Requests can't start in the past or overlap another open or approved one.
- Notifications: approvers are told when a request reaches them or is cancelled while they hold it (super admins when nobody is assigned); the person who asked is told when it is approved or rejected, not at each step. One stays unread until opened, "Mark all as read" is used, or someone decides the request. They disappear after 90 days. Database triggers write them for every kind of request; a timesheet reminder kind exists but nothing sends it yet. Not sent by email.
- Phone and home address are optional. Super admins see everyone's, admins see regular users', and each person may see their own.
- One email belongs to one company for now.
- Undecided: whether someone can belong to more than one company, the email sender for launch (Gmail is for testing).

## Brand Commitments
- Name: TimePulz. The logo is original to this project.
- Reference images supplied by the user (kept local, not published) set the visual feel. The palette is deliberately TimePulz's own: indigo and apricot.

## Evidence on Hand
No customers, testimonials, or usage figures exist. Do not invent any.
