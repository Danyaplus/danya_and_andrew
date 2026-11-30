// Original database CHECK predicates, enforced for changed rows in the transaction.
export const checks={
  "codumi_duel_invites": [
    [
      "codumi_duel_invites_check",
      "((`from_user_id` <> `to_user_id`))"
    ],
    [
      "codumi_duel_invites_status_check",
      "((`status` IN ('pending', 'accepted', 'declined', 'cancelled')))"
    ]
  ],
  "direct_chat_reads": [
    [
      "direct_chat_reads_check",
      "((`user_id` <> `friend_id`))"
    ]
  ],
  "direct_messages": [
    [
      "direct_messages_check",
      "((`from_user_id` <> `to_user_id`))"
    ]
  ],
  "friend_requests": [
    [
      "friend_requests_check",
      "((`from_user_id` <> `to_user_id`))"
    ]
  ],
  "friendships": [
    [
      "friendships_check",
      "((`user_a` <> `user_b`))"
    ],
    [
      "friendships_check1",
      "((`user_a` < `user_b`))"
    ]
  ],
  "codumi_admin_account_bans": [
    [
      "codumi_admin_account_bans_range",
      "(((`expires_at` IS NULL) OR (`expires_at` > `start_at`)))"
    ]
  ],
  "codumi_admin_ip_bans": [
    [
      "codumi_admin_ip_bans_range",
      "(((`expires_at` IS NULL) OR (`expires_at` > `start_at`)))"
    ]
  ],
  "codumi_badge_claims": [
    [
      "codumi_badge_claims_xp_reward_check",
      "(((`xp_reward` >= 1) AND (`xp_reward` <= 3000)))"
    ]
  ],
  "codumi_coin_ledger": [
    [
      "codumi_coin_ledger_amount_check",
      "((`amount` <> 0))"
    ]
  ],
  "codumi_coin_wallets": [
    [
      "codumi_coin_wallets_coins_check",
      "((`coins` >= 0))"
    ]
  ],
  "codumi_daily_reward_claims": [
    [
      "codumi_daily_reward_claims_streak_day_check",
      "((`streak_day` > 0))"
    ]
  ],
  "codumi_daily_reward_state": [
    [
      "codumi_daily_reward_state_streak_check",
      "((`streak` >= 0))"
    ]
  ],
  "codumi_fair_reward_claims": [
    [
      "codumi_fair_reward_claims_outcome_check",
      "((`outcome` IN ('win', 'draw')))"
    ]
  ],
  "codumi_game_availability": [
    [
      "codumi_game_availability_status_check",
      "((`status` IN ('enabled', 'matchmaking_off', 'maintenance', 'disabled')))"
    ]
  ],
  "codumi_market_categories": [
    [
      "codumi_market_categories_kind_check",
      "((`kind` IN ('site', 'background', 'emoji', 'frame', 'title', 'card', 'bundle')))"
    ],
    [
      "codumi_market_categories_name_check",
      "(((CHAR_LENGTH(TRIM(`name`)) >= 2) AND (CHAR_LENGTH(TRIM(`name`)) <= 46)))"
    ]
  ],
  "codumi_market_equipped": [
    [
      "codumi_market_equipped_kind_check",
      "((`kind` IN ('site', 'background', 'emoji', 'frame', 'title', 'card')))"
    ]
  ],
  "codumi_market_products": [
    [
      "codumi_market_products_art_mode_check",
      "((`art_mode` IN ('emoji', 'image', 'text')))"
    ],
    [
      "codumi_market_products_check",
      "(((`sale_price` >= 0) AND (`sale_price` < `price`)))"
    ],
    [
      "codumi_market_products_kind_check",
      "((`kind` IN ('site', 'background', 'emoji', 'frame', 'title', 'card', 'bundle')))"
    ],
    [
      "codumi_market_products_price_check",
      "(((`price` >= 0) AND (`price` <= 1000000)))"
    ],
    [
      "codumi_market_products_title_check",
      "(((CHAR_LENGTH(`title`) >= 2) AND (CHAR_LENGTH(`title`) <= 90)))"
    ]
  ],
  "codumi_market_sections": [
    [
      "codumi_market_sections_item_ids_check",
      "((JSON_TYPE(`item_ids`) = 'ARRAY'))"
    ],
    [
      "codumi_market_sections_section_type_check",
      "((`section_type` IN ('legacy', 'color', 'category', 'promotion')))"
    ]
  ],
  "codumi_match_escrows": [
    [
      "codumi_match_escrows_players_different",
      "((`player_a` <> `player_b`))"
    ],
    [
      "codumi_match_escrows_stake_check",
      "((`stake` = 25))"
    ],
    [
      "codumi_match_escrows_state_check",
      "((`state` IN ('held', 'settled', 'refunded')))"
    ]
  ],
  "codumi_match_results": [
    [
      "codumi_match_results_outcome_check",
      "((`outcome` IN ('win', 'loss', 'draw', 'completed')))"
    ]
  ],
  "codumi_match_reward_entries": [
    [
      "codumi_match_reward_entries_coins_earned_check",
      "((`coins_earned` >= 0))"
    ],
    [
      "codumi_match_reward_entries_outcome_check",
      "((`outcome` IN ('win', 'draw')))"
    ],
    [
      "codumi_match_reward_entries_xp_earned_check",
      "((`xp_earned` >= 0))"
    ]
  ],
  "codumi_match_reward_rooms": [
    [
      "codumi_match_reward_distinct_players",
      "((`player_low` <> `player_high`))"
    ],
    [
      "codumi_match_reward_winner_in_room",
      "(((`winner_id` IS NULL) OR ((`winner_id` = `player_low`) OR (`winner_id` = `player_high`))))"
    ]
  ],
  "codumi_notifications": [
    [
      "codumi_notifications_kind_check",
      "((`kind` IN ('friend_request', 'friend_accepted', 'party_invite', 'achievement', 'match', 'level_up', 'tournament')))"
    ]
  ],
  "codumi_platform_announcements": [
    [
      "codumi_platform_announcement_dates",
      "((`end_at` > `start_at`))"
    ],
    [
      "codumi_platform_announcements_original_text_check",
      "(((CHAR_LENGTH(`original_text`) >= 1) AND (CHAR_LENGTH(`original_text`) <= 500)))"
    ]
  ],
  "codumi_player_progress": [
    [
      "codumi_player_progress_matches_finished_check",
      "((`matches_finished` >= 0))"
    ],
    [
      "codumi_player_progress_max_friends_check",
      "((`max_friends` >= 0))"
    ]
  ],
  "codumi_profile_showcase": [
    [
      "codumi_showcase_badge_array",
      "(((JSON_TYPE(`badge_ids`) = 'ARRAY') AND (JSON_LENGTH(`badge_ids`) <= 3)))"
    ]
  ],
  "codumi_quest_claims": [
    [
      "codumi_quest_claims_period_type_check",
      "((`period_type` IN ('daily', 'weekly')))"
    ]
  ],
  "codumi_server_events": [
    [
      "codumi_server_events_kind_check",
      "((`kind` IN ('disconnect', 'http_error', 'match_error', 'system')))"
    ],
    [
      "codumi_server_events_review_state_check",
      "((`review_state` IN ('open', 'ignored', 'resolved', 'escalated')))"
    ],
    [
      "codumi_server_events_severity_check",
      "((`severity` IN ('info', 'warning', 'error')))"
    ]
  ],
  "codumi_support_tickets": [
    [
      "codumi_support_tickets_body_check",
      "(((CHAR_LENGTH(`body`) >= 15) AND (CHAR_LENGTH(`body`) <= 4000)))"
    ],
    [
      "codumi_support_tickets_category_check",
      "((`category` IN ('player_report', 'bug', 'feedback', 'suggestion', 'other')))"
    ],
    [
      "codumi_support_tickets_status_check",
      "((`status` IN ('new', 'reviewing', 'resolved', 'rejected')))"
    ],
    [
      "codumi_support_tickets_title_check",
      "(((CHAR_LENGTH(`title`) >= 5) AND (CHAR_LENGTH(`title`) <= 120)))"
    ]
  ],
  "users": [
    [
      "users_language_check",
      "((`language` IN ('uk', 'ru', 'en')))"
    ]
  ]
};
export const primaryKeyMap={
  "codumi_admin_account_bans": [
    "user_id"
  ],
  "codumi_admin_audit": [
    "id"
  ],
  "codumi_admin_coin_ledger": [
    "id"
  ],
  "codumi_admin_ip_bans": [
    "ip"
  ],
  "codumi_admin_ip_visits": [
    "user_id",
    "ip"
  ],
  "codumi_admin_match_telemetry": [
    "room_id"
  ],
  "codumi_badge_claims": [
    "user_id",
    "badge_id"
  ],
  "codumi_coin_ledger": [
    "user_id",
    "source"
  ],
  "codumi_coin_wallets": [
    "user_id"
  ],
  "codumi_daily_reward_claims": [
    "user_id",
    "claim_date"
  ],
  "codumi_daily_reward_state": [
    "user_id"
  ],
  "codumi_duel_invites": [
    "id"
  ],
  "codumi_extra_purchases": [
    "user_id",
    "item_id"
  ],
  "codumi_fair_reward_claims": [
    "room_id",
    "user_id"
  ],
  "codumi_game_availability": [
    "game_id"
  ],
  "codumi_market_builtin_catalog": [
    "item_id"
  ],
  "codumi_market_categories": [
    "id"
  ],
  "codumi_market_equipped": [
    "user_id",
    "kind"
  ],
  "codumi_market_legacy_overrides": [
    "item_id"
  ],
  "codumi_market_owned": [
    "user_id",
    "product_id"
  ],
  "codumi_market_products": [
    "id"
  ],
  "codumi_market_sections": [
    "id"
  ],
  "codumi_match_awards": [
    "room_id",
    "user_id"
  ],
  "codumi_match_escrows": [
    "room_id"
  ],
  "codumi_match_results": [
    "room_id",
    "user_id"
  ],
  "codumi_match_reward_entries": [
    "room_id",
    "user_id"
  ],
  "codumi_match_reward_rooms": [
    "room_id"
  ],
  "codumi_notifications": [
    "id"
  ],
  "codumi_owned_cosmetics": [
    "user_id",
    "item_id"
  ],
  "codumi_owned_titles": [
    "user_id",
    "title_id"
  ],
  "codumi_platform_announcements": [
    "id"
  ],
  "codumi_player_progress": [
    "user_id"
  ],
  "codumi_profile_extras": [
    "user_id"
  ],
  "codumi_profile_looks": [
    "user_id"
  ],
  "codumi_profile_showcase": [
    "user_id"
  ],
  "codumi_quest_claims": [
    "user_id",
    "period_type",
    "period_key",
    "quest_id"
  ],
  "codumi_server_events": [
    "id"
  ],
  "codumi_support_tickets": [
    "id"
  ],
  "codumi_verified_match_payouts": [
    "room_id"
  ],
  "direct_chat_reads": [
    "user_id",
    "friend_id"
  ],
  "direct_message_hidden": [
    "user_id",
    "message_id"
  ],
  "direct_messages": [
    "id"
  ],
  "friend_requests": [
    "from_user_id",
    "to_user_id"
  ],
  "friendships": [
    "user_a",
    "user_b"
  ],
  "sessions": [
    "token_hash"
  ],
  "users": [
    "id"
  ],
  "storage_buckets": [
    "id"
  ],
  "storage_objects": [
    "id"
  ]
};
