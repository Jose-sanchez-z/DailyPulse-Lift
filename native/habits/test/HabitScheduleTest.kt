package com.dailypulse.lift

import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class HabitScheduleTest {
    private val day = LocalDate.parse("2026-12-16")
    @Test fun filtersWeekdaysAndCompletion() {
        assertTrue(eligible(day, "", setOf(2), 0, emptySet()))
        assertFalse(eligible(day, "", setOf(1), 0, emptySet()))
        assertFalse(eligible(day, "", setOf(2), 0, setOf(day.toString())))
    }
    @Test fun respectsQuotaAndTasks() {
        assertFalse(eligible(day, "", emptySet(), 1, setOf("2026-12-14")))
        assertFalse(eligible(day, "2026-12-17", emptySet(), 0, emptySet()))
    }
}
