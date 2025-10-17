;; Pay-Per-Use Service Smart Contract
;; A prepaid credit-based service where users buy credits and consume them per use

;; Constants
(define-constant contract-owner tx-sender)
(define-constant err-owner-only (err u100))
(define-constant err-insufficient-credits (err u101))
(define-constant err-invalid-amount (err u102))
(define-constant err-service-paused (err u103))
(define-constant err-invalid-price (err u104))
(define-constant err-no-credits (err u105))

;; Data Variables
(define-data-var service-price uint u10) ;; Price per use in microSTX
(define-data-var service-paused bool false)
(define-data-var total-revenue uint u0)
(define-data-var total-uses uint u0)

;; Data Maps
(define-map user-credits principal uint)
(define-map user-total-uses principal uint)

;; Private Functions
(define-private (get-user-credits (user principal))
  (default-to u0 (map-get? user-credits user))
)

(define-private (get-user-uses (user principal))
  (default-to u0 (map-get? user-total-uses user))
)

;; Read-Only Functions
(define-read-only (get-service-price)
  (var-get service-price)
)

(define-read-only (is-service-paused)
  (var-get service-paused)
)

(define-read-only (get-balance (user principal))
  (get-user-credits user)
)

(define-read-only (get-usage-count (user principal))
  (get-user-uses user)
)

(define-read-only (get-contract-stats)
  {
    total-revenue: (var-get total-revenue),
    total-uses: (var-get total-uses),
    service-price: (var-get service-price),
    paused: (var-get service-paused)
  }
)

(define-read-only (calculate-credits (stx-amount uint))
  (/ (* stx-amount u1000000) (var-get service-price))
)

;; Public Functions

;; Buy credits by sending STX
(define-public (buy-credits (stx-amount uint))
  (let
    (
      (sender tx-sender)
      (current-credits (get-user-credits sender))
      (price (var-get service-price))
      (credits-to-add (/ (* stx-amount u1000000) price))
    )
    (asserts! (> stx-amount u0) err-invalid-amount)
    (asserts! (> credits-to-add u0) err-invalid-amount)
    
    ;; Transfer STX to contract
    (try! (stx-transfer? stx-amount sender (as-contract tx-sender)))
    
    ;; Update user credits
    (map-set user-credits sender (+ current-credits credits-to-add))
    
    ;; Update total revenue
    (var-set total-revenue (+ (var-get total-revenue) stx-amount))
    
    (ok credits-to-add)
  )
)

;; Use the service (consumes one credit)
(define-public (use-service)
  (let
    (
      (sender tx-sender)
      (current-credits (get-user-credits sender))
      (current-uses (get-user-uses sender))
    )
    (asserts! (not (var-get service-paused)) err-service-paused)
    (asserts! (>= current-credits u1) err-insufficient-credits)
    
    ;; Deduct one credit
    (map-set user-credits sender (- current-credits u1))
    
    ;; Increment usage counter
    (map-set user-total-uses sender (+ current-uses u1))
    
    ;; Update global stats
    (var-set total-uses (+ (var-get total-uses) u1))
    
    (ok true)
  )
)

;; Use service multiple times
(define-public (use-service-bulk (times uint))
  (let
    (
      (sender tx-sender)
      (current-credits (get-user-credits sender))
      (current-uses (get-user-uses sender))
    )
    (asserts! (> times u0) err-invalid-amount)
    (asserts! (not (var-get service-paused)) err-service-paused)
    (asserts! (>= current-credits times) err-insufficient-credits)
    
    ;; Deduct credits
    (map-set user-credits sender (- current-credits times))
    
    ;; Increment usage counter
    (map-set user-total-uses sender (+ current-uses times))
    
    ;; Update global stats
    (var-set total-uses (+ (var-get total-uses) times))
    
    (ok times)
  )
)

;; Admin Functions

;; Update service price (owner only)
(define-public (set-service-price (new-price uint))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (> new-price u0) err-invalid-price)
    (var-set service-price new-price)
    (ok true)
  )
)

;; Pause/unpause service (owner only)
(define-public (set-service-status (paused bool))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (var-set service-paused paused)
    (ok true)
  )
)

;; Withdraw revenue (owner only)
(define-public (withdraw (amount uint))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (> amount u0) err-invalid-amount)
    (as-contract (stx-transfer? amount tx-sender contract-owner))
  )
)

;; Gift credits to a user (owner only)
(define-public (gift-credits (recipient principal) (credits uint))
  (let
    (
      (current-credits (get-user-credits recipient))
    )
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (> credits u0) err-invalid-amount)
    
    (map-set user-credits recipient (+ current-credits credits))
    (ok true)
  )
)