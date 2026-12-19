
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "academic_calendars": {
                  Row: {
                    "edited_at": string | null,"file_name": string | null,"file_path": string | null,"semester": string,"uploaded_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "edited_at"?: string | null,"file_name"?: string | null,"file_path"?: string | null,"semester"?: string,"uploaded_at"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "edited_at"?: string | null,"file_name"?: string | null,"file_path"?: string | null,"semester"?: string,"uploaded_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"academic_events": {
                  Row: {
                    "category": string,"confidence": string | null,"course_id": string | null,"date_precision": string,"end_date": string | null,"id": string,"note": string | null,"original_text": string | null,"source": string,"start_date": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"confidence"?: string | null,"course_id"?: string | null,"date_precision"?: string,"end_date"?: string | null,"id"?: string,"note"?: string | null,"original_text"?: string | null,"source"?: string,"start_date": string,"title": string,"user_id"?: string
                  }
                  Update: {
                    "category"?: string,"confidence"?: string | null,"course_id"?: string | null,"date_precision"?: string,"end_date"?: string | null,"id"?: string,"note"?: string | null,"original_text"?: string | null,"source"?: string,"start_date"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "academic_events_course_id_user_id_fkey"
      columns: ["course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "academic_events_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "academic_calendars"
      referencedColumns: ["user_id"]
    }
                  ]
                },"assignments": {
                  Row: {
                    "assigned_date": string,"complexity": string,"course_id": string,"created_at": string,"description": string,"due_date": string,"estimated_hours": number,"grade": number | null,"id": string,"max_grade": number,"priority": string,"status": string,"submitted_at": string | null,"title": string,"type": string,"user_id": string,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_date"?: string,"complexity"?: string,"course_id": string,"created_at"?: string,"description"?: string,"due_date": string,"estimated_hours"?: number,"grade"?: number | null,"id"?: string,"max_grade"?: number,"priority"?: string,"status"?: string,"submitted_at"?: string | null,"title": string,"type": string,"user_id"?: string,"weight"?: number
                  }
                  Update: {
                    "assigned_date"?: string,"complexity"?: string,"course_id"?: string,"created_at"?: string,"description"?: string,"due_date"?: string,"estimated_hours"?: number,"grade"?: number | null,"id"?: string,"max_grade"?: number,"priority"?: string,"status"?: string,"submitted_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "assignments_course_id_user_id_fkey"
      columns: ["course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"class_meetings": {
                  Row: {
                    "course_id": string,"day": string,"end_time": string,"id": string,"location": string,"sort_order": number,"start_time": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"day": string,"end_time": string,"id"?: string,"location"?: string,"sort_order"?: number,"start_time": string,"type": string,"user_id"?: string
                  }
                  Update: {
                    "course_id"?: string,"day"?: string,"end_time"?: string,"id"?: string,"location"?: string,"sort_order"?: number,"start_time"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "class_meetings_course_id_user_id_fkey"
      columns: ["course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "context_course_id": string | null,"context_material_id": string | null,"created_at": string,"id": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "context_course_id"?: string | null,"context_material_id"?: string | null,"created_at"?: string,"id"?: string,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "context_course_id"?: string | null,"context_material_id"?: string | null,"created_at"?: string,"id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_context_course_id_user_id_fkey"
      columns: ["context_course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "conversations_context_material_id_user_id_fkey"
      columns: ["context_material_id","user_id"]
isOneToOne: false
      referencedRelation: "materials"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "code": string,"color": string,"created_at": string,"credits": number,"description": string,"id": string,"instructor": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"color"?: string,"created_at"?: string,"credits"?: number,"description"?: string,"id"?: string,"instructor"?: string,"title": string,"user_id"?: string
                  }
                  Update: {
                    "code"?: string,"color"?: string,"created_at"?: string,"credits"?: number,"description"?: string,"id"?: string,"instructor"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"error_reports": {
                  Row: {
                    "app_version": string | null,"created_at": string,"id": string,"kind": string,"message": string,"route": string | null,"stack": string | null,"user_agent": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "app_version"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"message": string,"route"?: string | null,"stack"?: string | null,"user_agent"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "app_version"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"message"?: string,"route"?: string | null,"stack"?: string | null,"user_agent"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"exams": {
                  Row: {
                    "course_id": string,"coverage_from_week": number | null,"coverage_to_week": number | null,"created_at": string,"duration_minutes": number,"grade": number | null,"id": string,"location": string,"max_grade": number,"starts_at": string,"title": string,"topics": (string)[],"type": string,"user_id": string,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"coverage_from_week"?: number | null,"coverage_to_week"?: number | null,"created_at"?: string,"duration_minutes": number,"grade"?: number | null,"id"?: string,"location"?: string,"max_grade"?: number,"starts_at": string,"title": string,"topics"?: (string)[],"type": string,"user_id"?: string,"weight"?: number
                  }
                  Update: {
                    "course_id"?: string,"coverage_from_week"?: number | null,"coverage_to_week"?: number | null,"created_at"?: string,"duration_minutes"?: number,"grade"?: number | null,"id"?: string,"location"?: string,"max_grade"?: number,"starts_at"?: string,"title"?: string,"topics"?: (string)[],"type"?: string,"user_id"?: string,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "exams_course_id_user_id_fkey"
      columns: ["course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"materials": {
                  Row: {
                    "analysis": Json | null,"body": string | null,"course_id": string,"estimate_override": Json | null,"file_name": string | null,"file_path": string | null,"file_size_kb": number | null,"file_type": string | null,"id": string,"kind": string,"study_plan": Json | null,"summary": Json | null,"title": string,"type": string,"uploaded_at": string,"url": string | null,"user_id": string,"week": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "analysis"?: Json | null,"body"?: string | null,"course_id": string,"estimate_override"?: Json | null,"file_name"?: string | null,"file_path"?: string | null,"file_size_kb"?: number | null,"file_type"?: string | null,"id"?: string,"kind": string,"study_plan"?: Json | null,"summary"?: Json | null,"title": string,"type": string,"uploaded_at"?: string,"url"?: string | null,"user_id"?: string,"week"?: number | null
                  }
                  Update: {
                    "analysis"?: Json | null,"body"?: string | null,"course_id"?: string,"estimate_override"?: Json | null,"file_name"?: string | null,"file_path"?: string | null,"file_size_kb"?: number | null,"file_type"?: string | null,"id"?: string,"kind"?: string,"study_plan"?: Json | null,"summary"?: Json | null,"title"?: string,"type"?: string,"uploaded_at"?: string,"url"?: string | null,"user_id"?: string,"week"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "materials_course_id_user_id_fkey"
      columns: ["course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "action": string | null,"content": string,"context_course_id": string | null,"context_material_id": string | null,"conversation_id": string,"created_at": string,"id": string,"role": string,"source": string | null,"style": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action"?: string | null,"content": string,"context_course_id"?: string | null,"context_material_id"?: string | null,"conversation_id": string,"created_at"?: string,"id"?: string,"role": string,"source"?: string | null,"style"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "action"?: string | null,"content"?: string,"context_course_id"?: string | null,"context_material_id"?: string | null,"conversation_id"?: string,"created_at"?: string,"id"?: string,"role"?: string,"source"?: string | null,"style"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_context_course_id_user_id_fkey"
      columns: ["context_course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "messages_context_material_id_user_id_fkey"
      columns: ["context_material_id","user_id"]
isOneToOne: false
      referencedRelation: "materials"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "messages_conversation_id_user_id_fkey"
      columns: ["conversation_id","user_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "assignment_id": string | null,"course_id": string | null,"created_at": string,"exam_id": string | null,"id": string,"material_id": string | null,"message": string,"priority": string,"project_id": string | null,"read": boolean,"task_id": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id"?: string | null,"course_id"?: string | null,"created_at"?: string,"exam_id"?: string | null,"id"?: string,"material_id"?: string | null,"message"?: string,"priority"?: string,"project_id"?: string | null,"read"?: boolean,"task_id"?: string | null,"title": string,"type": string,"user_id"?: string
                  }
                  Update: {
                    "assignment_id"?: string | null,"course_id"?: string | null,"created_at"?: string,"exam_id"?: string | null,"id"?: string,"material_id"?: string | null,"message"?: string,"priority"?: string,"project_id"?: string | null,"read"?: boolean,"task_id"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_assignment_id_user_id_fkey"
      columns: ["assignment_id","user_id"]
isOneToOne: false
      referencedRelation: "assignments"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "notifications_course_id_user_id_fkey"
      columns: ["course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "notifications_exam_id_user_id_fkey"
      columns: ["exam_id","user_id"]
isOneToOne: false
      referencedRelation: "exams"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "notifications_material_id_user_id_fkey"
      columns: ["material_id","user_id"]
isOneToOne: false
      referencedRelation: "materials"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "notifications_project_id_user_id_fkey"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "notifications_task_id_user_id_fkey"
      columns: ["task_id","user_id"]
isOneToOne: false
      referencedRelation: "study_tasks"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"preferences": {
                  Row: {
                    "checklist_hidden": boolean,"daily_study_hours": number,"email_reminders": boolean,"max_session_minutes": number,"notification_types": NonNullable<Json>,"plan_accepted": boolean,"preferences_checked": boolean,"preferred_study_times": (string)[],"reminder_lead_days": NonNullable<Json>,"study_days": (unknown)[],"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checklist_hidden"?: boolean,"daily_study_hours"?: number,"email_reminders"?: boolean,"max_session_minutes"?: number,"notification_types"?: NonNullable<Json>,"plan_accepted"?: boolean,"preferences_checked"?: boolean,"preferred_study_times"?: (string)[],"reminder_lead_days"?: NonNullable<Json>,"study_days"?: (unknown)[],"user_id"?: string,"week_start"?: string
                  }
                  Update: {
                    "checklist_hidden"?: boolean,"daily_study_hours"?: number,"email_reminders"?: boolean,"max_session_minutes"?: number,"notification_types"?: NonNullable<Json>,"plan_accepted"?: boolean,"preferences_checked"?: boolean,"preferred_study_times"?: (string)[],"reminder_lead_days"?: NonNullable<Json>,"study_days"?: (unknown)[],"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "academic_year": string | null,"avatar_path": string | null,"avatar_url": string | null,"created_at": string,"credit_system": string,"email": string,"faculty": string,"first_name": string,"last_name": string,"major": string,"preferred_name": string | null,"semester": string,"student_number": string,"teaching_week_one": string,"time_zone": string,"university": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year"?: string | null,"avatar_path"?: string | null,"avatar_url"?: string | null,"created_at"?: string,"credit_system"?: string,"email"?: string,"faculty"?: string,"first_name"?: string,"last_name"?: string,"major"?: string,"preferred_name"?: string | null,"semester"?: string,"student_number"?: string,"teaching_week_one"?: string,"time_zone"?: string,"university"?: string,"user_id"?: string
                  }
                  Update: {
                    "academic_year"?: string | null,"avatar_path"?: string | null,"avatar_url"?: string | null,"created_at"?: string,"credit_system"?: string,"email"?: string,"faculty"?: string,"first_name"?: string,"last_name"?: string,"major"?: string,"preferred_name"?: string | null,"semester"?: string,"student_number"?: string,"teaching_week_one"?: string,"time_zone"?: string,"university"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"project_milestones": {
                  Row: {
                    "completed": boolean,"due_date": string,"id": string,"project_id": string,"sort_order": number,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed"?: boolean,"due_date": string,"id"?: string,"project_id": string,"sort_order"?: number,"title": string,"user_id"?: string
                  }
                  Update: {
                    "completed"?: boolean,"due_date"?: string,"id"?: string,"project_id"?: string,"sort_order"?: number,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_milestones_project_id_user_id_fkey"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "complexity": string,"course_id": string,"created_at": string,"description": string,"due_date": string,"estimated_hours": number,"grade": number | null,"id": string,"max_grade": number,"priority": string,"start_date": string,"status": string,"team_members": (string)[],"title": string,"user_id": string,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "complexity"?: string,"course_id": string,"created_at"?: string,"description"?: string,"due_date": string,"estimated_hours"?: number,"grade"?: number | null,"id"?: string,"max_grade"?: number,"priority"?: string,"start_date"?: string,"status"?: string,"team_members"?: (string)[],"title": string,"user_id"?: string,"weight"?: number
                  }
                  Update: {
                    "complexity"?: string,"course_id"?: string,"created_at"?: string,"description"?: string,"due_date"?: string,"estimated_hours"?: number,"grade"?: number | null,"id"?: string,"max_grade"?: number,"priority"?: string,"start_date"?: string,"status"?: string,"team_members"?: (string)[],"title"?: string,"user_id"?: string,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_course_id_user_id_fkey"
      columns: ["course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"session_series": {
                  Row: {
                    "id": string,"interval_weeks": number,"skip_no_class_days": boolean,"until_date": string,"user_id": string,"weekdays": (unknown)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"interval_weeks": number,"skip_no_class_days"?: boolean,"until_date": string,"user_id"?: string,"weekdays": (unknown)[]
                  }
                  Update: {
                    "id"?: string,"interval_weeks"?: number,"skip_no_class_days"?: boolean,"until_date"?: string,"user_id"?: string,"weekdays"?: (unknown)[]
                  }
                  Relationships: [
                    
                  ]
                },"study_progress": {
                  Row: {
                    "course_id": string,"current_grade": number,"last_studied_at": string | null,"topics_completed": number,"total_hours_studied": number,"total_topics": number,"user_id": string,"weekly_goal_hours": number,"weekly_history": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"current_grade"?: number,"last_studied_at"?: string | null,"topics_completed"?: number,"total_hours_studied"?: number,"total_topics"?: number,"user_id"?: string,"weekly_goal_hours"?: number,"weekly_history"?: NonNullable<Json>
                  }
                  Update: {
                    "course_id"?: string,"current_grade"?: number,"last_studied_at"?: string | null,"topics_completed"?: number,"total_hours_studied"?: number,"total_topics"?: number,"user_id"?: string,"weekly_goal_hours"?: number,"weekly_history"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "study_progress_course_id_user_id_fkey"
      columns: ["course_id","user_id"]
isOneToOne: true
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"study_sessions": {
                  Row: {
                    "assignment_id": string | null,"completed_at": string | null,"course_id": string,"detached": boolean,"ends_at": string,"exam_id": string | null,"id": string,"is_auto_generated": boolean,"material_id": string | null,"notes": string | null,"project_id": string | null,"reason": string | null,"series_id": string | null,"series_slot": string | null,"starts_at": string,"task_id": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id"?: string | null,"completed_at"?: string | null,"course_id": string,"detached"?: boolean,"ends_at": string,"exam_id"?: string | null,"id"?: string,"is_auto_generated"?: boolean,"material_id"?: string | null,"notes"?: string | null,"project_id"?: string | null,"reason"?: string | null,"series_id"?: string | null,"series_slot"?: string | null,"starts_at": string,"task_id"?: string | null,"title": string,"type": string,"user_id"?: string
                  }
                  Update: {
                    "assignment_id"?: string | null,"completed_at"?: string | null,"course_id"?: string,"detached"?: boolean,"ends_at"?: string,"exam_id"?: string | null,"id"?: string,"is_auto_generated"?: boolean,"material_id"?: string | null,"notes"?: string | null,"project_id"?: string | null,"reason"?: string | null,"series_id"?: string | null,"series_slot"?: string | null,"starts_at"?: string,"task_id"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "study_sessions_assignment_id_user_id_fkey"
      columns: ["assignment_id","user_id"]
isOneToOne: false
      referencedRelation: "assignments"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "study_sessions_course_id_user_id_fkey"
      columns: ["course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "study_sessions_exam_id_user_id_fkey"
      columns: ["exam_id","user_id"]
isOneToOne: false
      referencedRelation: "exams"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "study_sessions_material_id_user_id_fkey"
      columns: ["material_id","user_id"]
isOneToOne: false
      referencedRelation: "materials"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "study_sessions_project_id_user_id_fkey"
      columns: ["project_id","user_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "study_sessions_task_id_user_id_fkey"
      columns: ["task_id","user_id"]
isOneToOne: false
      referencedRelation: "study_tasks"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "study_sessions_user_id_series_id_fkey"
      columns: ["user_id","series_id"]
isOneToOne: false
      referencedRelation: "session_series"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"study_tasks": {
                  Row: {
                    "course_id": string,"created_at": string,"estimated_minutes": number | null,"id": string,"priority": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"estimated_minutes"?: number | null,"id"?: string,"priority"?: string | null,"title": string,"user_id"?: string
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"estimated_minutes"?: number | null,"id"?: string,"priority"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "study_tasks_course_id_user_id_fkey"
      columns: ["course_id","user_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id","user_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_academic_event":
{ Args: { "p_event": Json }; Returns: {
              "category": string,
"confidence": string | null,
"course_id": string | null,
"date_precision": string,
"end_date": string | null,
"id": string,
"note": string | null,
"original_text": string | null,
"source": string,
"start_date": string,
"title": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "academic_events"
        isOneToOne: true
        isSetofReturn: false
      } },
"apply_session_batch":
{ Args: { "p_add": Json,"p_put": Json,"p_remove": (string)[],"p_series": Json }; Returns: Json
                           },
"save_academic_calendar":
{ Args: { "p_events": Json,"p_file_name"?: string,"p_file_path"?: string,"p_keep_upload"?: boolean,"p_semester"?: string }; Returns: undefined
                           },
"save_course":
{ Args: { "p_course": Json,"p_id"?: string,"p_meetings": Json }; Returns: string
                           },
"storage_usage":
{ Args: Record<PropertyKey, never>; Returns: {
              "quota_bytes": number,"used_bytes": number
            }[]
                           },
"time_zone_names":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
