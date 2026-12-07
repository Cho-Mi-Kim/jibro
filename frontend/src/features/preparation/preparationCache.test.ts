import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { removeDeletedPreparation } from './preparationCache';

it('삭제 전 시작한 조회가 기록을 되살리지 않고 같은 계정의 연결 메모만 제거한다', async () => {
    const client = new QueryClient();
    const rows = [{ id: 'deleted' }, { id: 'keep' }];
    const ownerArchive = ['archive', 'owner'];
    client.setQueryData(ownerArchive, rows);
    client.setQueryData(['archive', 'other'], rows);
    client.setQueryData(['references', 'owner', 'deleted'], [{ id: 'keep' }]);
    client.setQueryData(['references', 'owner', 'keep'], rows);
    let respond!: (value: typeof rows) => void;
    const inFlight = client
        .fetchQuery({
            queryKey: ownerArchive,
            queryFn: () =>
                new Promise<typeof rows>((resolve) => {
                    respond = resolve;
                }),
        })
        .catch(() => undefined);
    await removeDeletedPreparation(client, 'owner', 'deleted');
    respond(rows);
    await inFlight;
    expect(client.getQueryData(ownerArchive)).toEqual([{ id: 'keep' }]);
    expect(client.getQueryData(['archive', 'other'])).toEqual(rows);
    expect(
        client.getQueryData(['references', 'owner', 'deleted']),
    ).toBeUndefined();
    expect(client.getQueryData(['references', 'owner', 'keep'])).toEqual([
        { id: 'keep' },
    ]);
    client.clear();
});
