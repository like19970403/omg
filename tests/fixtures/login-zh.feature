Feature: 使用者登入
  Scenario: 使用者登入流程
    Given 我在登入頁
    When 我在「Email」欄位輸入 "user@example.com"
    And 我點擊「登入」按鈕
    Then 我看到儀表板
