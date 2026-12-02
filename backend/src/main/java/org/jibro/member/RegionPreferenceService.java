package org.jibro.member;

import java.util.List;
import java.util.UUID;

import org.jibro.auth.AccountService;
import org.jibro.auth.AuthService;
import org.jibro.global.common.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * A single commit prevents onboarding from closing after only one preference was saved.
 */
@Service
public class RegionPreferenceService {
    private final AccountService accounts;
    private final AuthService auth;
    private final AlertRepository alerts;

    public RegionPreferenceService(AccountService accounts, AuthService auth, AlertRepository alerts) {
        this.accounts = accounts;
        this.auth = auth;
        this.alerts = alerts;
    }

    @Transactional
    public AuthService.User save(UUID owner, List<String> regions, boolean enableNewNoticeAlerts) {
        if (enableNewNoticeAlerts && regions.isEmpty())
            throw new ApiException(400, "REGION_REQUIRED", "새 공고 알림을 받을 관심 지역을 선택해 주세요.");
        accounts.updateRegions(owner, regions);
        if (enableNewNoticeAlerts) alerts.enable(owner);
        return auth.user(owner.toString());
    }
}
