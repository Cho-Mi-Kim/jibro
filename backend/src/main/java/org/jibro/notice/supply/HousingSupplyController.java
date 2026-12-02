package org.jibro.notice.supply;

import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/notices/{noticeId}/housing-supply")
public class HousingSupplyController {
    private final HousingSupplyRepository repository;

    public HousingSupplyController(HousingSupplyRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public ResponseEntity<HousingSupply> get(@PathVariable UUID noticeId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(repository.publicFor(noticeId));
    }
}
