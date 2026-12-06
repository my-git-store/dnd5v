import { CallOptions, connect, WindowMessenger } from 'penpal'
import type { Connection, RemoteProxy } from 'penpal'

import { readStoredCharacter, writeStoredCharacter } from '@/api/characterStorage'
import type { Character } from '@/types/character'

type ParentMethods = {
    character: {
        getCharacter: () => Promise<Character | null | undefined | ''>
        updateCharacter: (list: Character) => Promise<Character>
    }
}

type SheetMethods = {
    saveCharacter: () => Promise<Character>
}

export const isEmbeddedCharacterSheet = window.parent !== window
let connection: Connection<ParentMethods> | undefined

async function getParentApi(methods?: SheetMethods): Promise<RemoteProxy<ParentMethods>> {
    if (!connection) {
        const parentOrigin = new URLSearchParams(window.location.search).get('parentOrigin')
        if (!parentOrigin) {
            throw new Error('Не указан адрес приложения с персонажем.')
        }
        const parentUrl = new URL(parentOrigin)
        if (parentUrl.protocol !== 'http:' && parentUrl.protocol !== 'https:') {
            throw new Error('Некорректный адрес приложения с персонажем.')
        }
        connection = connect<ParentMethods>({
            messenger: new WindowMessenger({
                remoteWindow: window.parent,
                allowedOrigins: [parentUrl.origin],
            }),
            methods,
            timeout: 15000,
        })
    }
    const activeConnection = connection
    try {
        return await activeConnection.promise
    } catch (error) {
        if (connection === activeConnection) disconnectCharacterApi()
        throw error
    }
}

export async function getCharacter(methods: SheetMethods): Promise<Character | null> {
    if (!isEmbeddedCharacterSheet) return readStoredCharacter() ?? null

    const parent = await getParentApi(methods)

    const list = await parent.character.getCharacter(new CallOptions({ timeout: 30000 }))
    return list === '' ? null : list ?? null
}

export async function updateCharacter(character: Character): Promise<Character> {
    if (!isEmbeddedCharacterSheet) {
        writeStoredCharacter(character)
        return character
    }

    const parent = await getParentApi()
    return parent.character.updateCharacter(character, new CallOptions({ timeout: 30000 }))
}

export function disconnectCharacterApi(): void {
    const previousConnection = connection
    connection = undefined
    previousConnection?.destroy()
}
