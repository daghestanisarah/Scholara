import { useCallback, useEffect, useState } from 'react'
import {
  createLinkMaterial,
  createNoteMaterial,
  deleteMaterial,
  getCourseMaterials,
  setMaterialStudyPlan,
  updateMaterial,
  uploadMaterialFile,
  type MaterialChanges,
  type NewLinkInput,
  type NewNoteInput,
  type StudyPlanInput,
  type UploadMaterialInput,
} from '@/services/courseMaterialService'
import { getCourses } from '@/services/courseService'
import { getStudySessions } from '@/services/studySessionService'
import type { Course, CourseMaterial, ID, StudySession } from '@/types'

export interface MaterialsData {
  courses: Course[]
  materials: CourseMaterial[]
  /** Needed to show which materials are already scheduled in the Study Planner. */
  sessions: StudySession[]
}

/**
 * Loads Study Materials' data through the service layer and exposes its write actions.
 * Every action saves first and then shows the saved record; if saving fails, the error
 * is thrown for the form to show and nothing on screen changes.
 */
export function useMaterialsData() {
  const [data, setData] = useState<MaterialsData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([getCourses(), getCourseMaterials(), getStudySessions()])
      .then(([courses, materials, sessions]) => {
        if (active) setData({ courses, materials, sessions })
      })
      .catch(() => {
        if (active) setError('Your study materials could not be loaded. Please try again.')
      })
    return () => {
      active = false
    }
  }, [])

  const add = useCallback((saved: CourseMaterial) => {
    setData((current) => current && { ...current, materials: [...current.materials, saved] })
    return saved
  }, [])

  const replace = useCallback((saved: CourseMaterial) => {
    setData(
      (current) =>
        current && {
          ...current,
          materials: current.materials.map((material) => (material.id === saved.id ? saved : material)),
        },
    )
    return saved
  }, [])

  const uploadFile = useCallback(async (input: UploadMaterialInput) => add(await uploadMaterialFile(input)), [add])
  const addLink = useCallback(async (input: NewLinkInput) => add(await createLinkMaterial(input)), [add])
  const addNote = useCallback(async (input: NewNoteInput) => add(await createNoteMaterial(input)), [add])

  const editMaterial = useCallback(
    async (id: ID, changes: MaterialChanges) => replace(await updateMaterial(id, changes)),
    [replace],
  )

  const setStudyPlan = useCallback(
    async (id: ID, plan: StudyPlanInput | null) => replace(await setMaterialStudyPlan(id, plan)),
    [replace],
  )

  /** Removes the material; its study sessions stay but are no longer linked (same as the service). */
  const removeMaterial = useCallback(async (id: ID): Promise<void> => {
    await deleteMaterial(id)
    setData(
      (current) =>
        current && {
          ...current,
          materials: current.materials.filter((material) => material.id !== id),
          sessions: current.sessions.map((session) => {
            if (session.relatedTo?.type !== 'material' || session.relatedTo.id !== id) return session
            const { relatedTo: _unlinked, ...rest } = session
            return rest
          }),
        },
    )
  }, [])

  return { data, error, uploadFile, addLink, addNote, editMaterial, setStudyPlan, removeMaterial }
}
