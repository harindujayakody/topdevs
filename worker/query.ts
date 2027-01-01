export default `
query($login: String!, $from: DateTime!, $year: DateTime!) {
    user(login: $login) { databaseId
        login
        name
        avatarUrl
        bio
        company
        websiteUrl
        location
        followers { totalCount }
        createdAt
        pullRequests { totalCount }
        issues { totalCount }
        year: contributionsCollection(from: $year) { totalCommitContributions }
        recent: contributionsCollection(from: $from) { hasAnyContributions }
        contributionsCollection {
            contributionCalendar { weeks { contributionDays { contributionCount } } }
            totalCommitContributions
            totalPullRequestContributions
            totalIssueContributions
            totalRepositoriesWithContributedCommits
            commitContributionsByRepository(maxRepositories: 100) {
                repository { nameWithOwner }
                contributions { totalCount }
            }
            pullRequestContributionsByRepository(maxRepositories: 100) {
                repository { nameWithOwner }
                contributions { totalCount }
            }
        }
        repositories(
            first: 100
            ownerAffiliations: OWNER
            isFork: false
            privacy: PUBLIC
            orderBy: { field: STARGAZERS, direction: DESC }
        ) {
            totalCount
            nodes {
                name
                description
                stargazerCount
                primaryLanguage { name }
            }
        }
    }
}
`;
