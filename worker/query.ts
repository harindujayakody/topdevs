export default `
query($login: String!) {
    user(login: $login) { databaseId
        login
        name
        avatarUrl
        bio
        company
        websiteUrl
        location
        followers { totalCount }
        contributionsCollection {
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
                stargazerCount
                primaryLanguage { name }
            }
        }
    }
}
`;
