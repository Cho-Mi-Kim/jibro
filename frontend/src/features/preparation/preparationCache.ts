import type { QueryClient } from '@tanstack/react-query';

const lists = ['preparations', 'archive', 'references'] as const;

export function refreshPreparationLists(client: QueryClient, owner?: string) {
    return Promise.all(
        lists.map((key) =>
            client.invalidateQueries({ queryKey: [key, owner] }),
        ),
    );
}

export async function removeDeletedPreparation(
    client: QueryClient,
    owner: string | undefined,
    id: string,
) {
    const records = [
        'preparation',
        'preparation-history',
        'preparation-history-detail',
        'preparation-deletion',
        'references',
    ].map((key) => ({ queryKey: [key, owner, id] }));
    const collections = lists.map((key) => ({ queryKey: [key, owner] }));
    // An earlier list request can finish after deletion and reinsert the row.
    await Promise.all(
        [...records, ...collections].map((query) =>
            client.cancelQueries(query),
        ),
    );
    records.forEach((query) => client.removeQueries(query));
    collections.forEach((query) =>
        client.setQueriesData<{ id: string }[]>(query, (rows) =>
            rows?.filter((row) => row.id !== id),
        ),
    );
}
