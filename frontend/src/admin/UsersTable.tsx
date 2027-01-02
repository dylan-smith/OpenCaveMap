import { useState } from 'react'
import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TableSortLabel from '@mui/material/TableSortLabel'
import Typography from '@mui/material/Typography'
import type { AdminUser } from './api'
import { userColumns } from './userColumns'
import type { Line, UserColumn, UserColumnId } from './userColumns'
import { openingSort, sortAfterClick, sortUsers } from './userSort'

type UsersTableProps = {
  users: AdminUser[]
}

const columns: readonly (UserColumn & { id: UserColumnId })[] = userColumns

// The user's column takes the width the others leave, and cuts a longer name or email short there.
const userColumnSx = { width: '100%', minWidth: 160, maxWidth: 0 }

// A list's values are in columns as wide in the header as in the rows, so that each is under its label: the active
// days of the last 7, the last 30 and all.
function LineText({ line }: { line: Line }) {
  return typeof line === 'string' ? (
    line
  ) : (
    <Box
      sx={{
        display: 'inline-grid',
        gridTemplateColumns: '20px 32px 44px',
        textAlign: 'right',
      }}
    >
      {line.map((value, index) => (
        <span key={index}>{value}</span>
      ))}
    </Box>
  )
}

function SecondaryLine({ line, title }: { line: Line; title?: string }) {
  return (
    <Typography
      variant="caption"
      component="div"
      color="textSecondary"
      noWrap
      title={title}
    >
      <LineText line={line} />
    </Typography>
  )
}

function UserCell({ column, user }: { column: UserColumn; user: AdminUser }) {
  const text = column.text(user)
  const secondaryText = column.secondaryText?.(user)
  const isUser = column.id === 'user'

  return (
    <TableCell
      align={column.numeric ? 'right' : 'left'}
      sx={isUser ? userColumnSx : undefined}
    >
      <Typography
        variant="body2"
        component="div"
        color={column.sortValue(user) === null ? 'textSecondary' : undefined}
        noWrap
        title={isUser ? String(text) : undefined}
      >
        <LineText line={text} />
      </Typography>
      {secondaryText && (
        <SecondaryLine
          line={secondaryText}
          title={isUser ? secondaryText : undefined}
        />
      )}
    </TableCell>
  )
}

// A row for each user, sorted by the main value of the column whose header is clicked. It fits the page at a desktop
// width, and on a narrower screen scrolls sideways.
function UsersTable({ users }: UsersTableProps) {
  const [sort, setSort] = useState(openingSort)

  return (
    <TableContainer>
      <Table
        size="small"
        sx={{ whiteSpace: 'nowrap', '& th, & td': { px: 1 } }}
      >
        <TableHead sx={{ '& th': { verticalAlign: 'bottom' } }}>
          <TableRow>
            {columns.map(
              ({ id, label, secondaryLabel, numeric, firstDirection }) => (
                <TableCell
                  key={id}
                  align={numeric ? 'right' : 'left'}
                  sortDirection={sort.column === id && sort.direction}
                >
                  <TableSortLabel
                    active={sort.column === id}
                    direction={
                      sort.column === id ? sort.direction : firstDirection
                    }
                    onClick={() => setSort(sortAfterClick(sort, id))}
                  >
                    {label}
                  </TableSortLabel>
                  {secondaryLabel && <SecondaryLine line={secondaryLabel} />}
                </TableCell>
              ),
            )}
          </TableRow>
        </TableHead>
        <TableBody sx={{ '& td': { verticalAlign: 'top' } }}>
          {/* Nothing in a user is sure to be unique, and a row holds no state, so its place is its key. */}
          {sortUsers(users, sort).map((user, index) => (
            <TableRow key={index}>
              {columns.map((column) => (
                <UserCell key={column.id} column={column} user={user} />
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default UsersTable
