Feature: User Login
  Scenario: A user signs in
    Given I am on the login page
    When I enter "user@example.com" into the "Email" field
    And I click the "LOG IN" button
    Then I see the dashboard
