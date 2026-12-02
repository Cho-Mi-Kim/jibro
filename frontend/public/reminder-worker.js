self.addEventListener('push', (event) => {
    event.waitUntil(
        self.registration.showNotification('집으로 · 공고 알림', {
            body: '알림함에서 새 공고와 변경 사항, 다가오는 일정을 확인하세요.',
            tag: 'jibro-reminders',
        }),
    );
});
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(
        self.clients.openWindow(
            new URL('alerts', self.registration.scope).href,
        ),
    );
});
