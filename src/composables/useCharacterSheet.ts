import { computed, ref } from 'vue'

import { getCharacter, updateCharacter } from '@/api/characterApi'
import { createEmptyCharacter } from '@/data/character.mock'
import type { Character } from '@/types/character'

const character = ref<Character | null>(null)

const savedSnapshot = ref<string | null>(null)

const isLoading = ref(true)

const isSaving = ref(false)

const loadError = ref<string | null>(null)

const saveError = ref<string | null>(null)

const isDirty = computed(
    () => character.value !== null && JSON.stringify(character.value) !== savedSnapshot.value,
)

let loadRequest: Promise<void> = Promise.resolve()

let saveRequest: Promise<void> | undefined

export function useCharacterSheet() {
    function load(): Promise<void> {
        loadRequest = loadCharacter()
        return loadRequest
    }

    async function loadCharacter(): Promise<void> {
        if (isSaving.value) return
        isLoading.value = true
        loadError.value = null
        saveError.value = null
        try {
            const stored = await getCharacter({ saveCharacter: flushCharacter })
            character.value = stored ?? createEmptyCharacter()
            savedSnapshot.value = stored ? JSON.stringify(stored) : null
        } catch {
            loadError.value =
                'Не удалось загрузить персонажа. Проверьте соединение и попробуйте ещё раз.'
        } finally {
            isLoading.value = false
        }
    }

    function save(): Promise<void> {
        if (!saveRequest) {
            saveRequest = saveChanges().finally(() => {
                saveRequest = undefined
            })
        }
        return saveRequest
    }

    async function saveChanges(): Promise<void> {
        if (!character.value || isLoading.value || isSaving.value || loadError.value || !isDirty.value)
            return
        isSaving.value = true
        saveError.value = null
        try {
            // Save sequentially so edits made during a request are sent in the next snapshot.
            do {
                const snapshot = JSON.stringify(character.value)

                const characterToSave: Character = JSON.parse(snapshot)
                await updateCharacter(characterToSave)
                savedSnapshot.value = snapshot
            } while (isDirty.value)
        } catch {
            saveError.value =
                'Не удалось сохранить персонажа. Изменения остаются в листе. Попробуйте ещё раз.'
        } finally {
            isSaving.value = false
        }
    }

    async function flushCharacter(): Promise<Character> {
        await loadRequest
        await save()
        if (loadError.value || saveError.value || !character.value) {
            throw new Error(loadError.value || saveError.value || 'Лист персонажа не загружен.')
        }
        return JSON.parse(JSON.stringify(character.value))
    }

    async function createCharacter(): Promise<void> {
        if (isLoading.value || isSaving.value) return
        character.value = createEmptyCharacter()
        savedSnapshot.value = null
        loadError.value = null
        await save()
    }

    return {
        character,
        isLoading,
        isSaving,
        loadError,
        saveError,
        isDirty,
        load,
        save,
        createCharacter,
    }
}
