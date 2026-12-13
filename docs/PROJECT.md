# Scholara — Project Overview

## Summary

**Scholara** is an AI-powered student assistant built as a university graduation project. It helps university students manage their academic responsibilities and improve how they learn.

This repository contains the **frontend** web application.

## Target users

University students who need to keep track of courses, deadlines and study material in one place, with AI help for understanding and reviewing content.

## Core features

| # | Feature | Description |
|---|---------|-------------|
| 1 | **Personalized study schedule** | Generates a study plan based on the student's courses, deadlines and availability. |
| 2 | **Complexity-based reminders** | Reminders for assignments and projects. Harder or larger tasks get earlier and more frequent reminders. |
| 3 | **AI chat tutor** | Chat interface for asking questions and getting explanations of course material. |
| 4 | **Material summarization** | Automatic summaries of lecture slides and study materials. |
| 5 | **Moodle integration** | Retrieves courses, assignments and learning materials from the university Moodle portal. |
| 6 | **Semester calendar** | The student uploads (or pastes) the university's academic calendar; Scholara finds the important dates (exam periods, holidays, breaks, deadlines), the student checks them, and later planning works around them. The Study Planner shows these dates, hatches holidays and breaks, and draws the class timetable, warning when a session overlaps a class. The Overview asks to set up the semester until a calendar exists, marks the dates on the week timeline and falls back to the next exam period in Next exam; search finds the dates; Settings can replace or remove the calendar. Phase 1 of 4 of the planning work (D-037 to D-039). |

## Likely pages (planned, not built yet)

These are expected, not final. Confirm with the project owner before building.

- Dashboard (overview: today's schedule, upcoming deadlines, recent materials)
- Courses / course detail (synced from Moodle)
- Study schedule / calendar
- Assignments & reminders
- AI chat
- Summaries (upload or select material → summary)
- Settings / profile (including Moodle connection)
- Login

## Current scope & boundaries

**In scope now (frontend phase):**
- Frontend UI built with **mock data**.
- Clean, scalable structure that can later connect to a real API.

**Out of scope until explicitly requested:**
- Backend / database
- Real AI services (LLM calls, summarization models)
- Real Moodle integration (API/auth)
- Authentication against a real server

When the backend exists, mock data will be replaced by real API calls inside `src/services/`. Pages and components should not need to change. See `ARCHITECTURE.md`.

## Guiding principles

- Appropriate complexity for a graduation project: simple, readable, demo-able.
- Consistent design (see `DESIGN_SYSTEM.md`).
- Every feature must work end-to-end with mock data before any backend work.
